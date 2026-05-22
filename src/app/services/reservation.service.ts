import { Injectable, signal } from '@angular/core';
import { Observable, from, map, catchError, switchMap, forkJoin, of } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { ToastService } from './toast.service';
import { SlotGeneratorService, TimeSlot as GeneratedTimeSlot } from './slot-generator.service';
import { createServiceErrorHandler, unwrapSupabaseArrayResponse } from './service-utils';
import { Reservation, TimeSlot, ReservationWithDetails, Member } from '../models/domain.models';
import { CreateReservationRequest, ReservationResult, ValidationResult, CancelReservationResult } from '../models/service.models';
import {
  DatabaseReservation,
  DatabaseReservationWithDetails,
  DatabaseReservationPartnerWithMember,
  DatabaseReservationTimeInfo,
  DatabaseMember,
} from '../types/database.types';

interface ReservationDraft {
  timeSlot: TimeSlot | null;
  partners: Member[];
}

@Injectable({
  providedIn: 'root'
})
export class ReservationService {
  private draftSignal = signal<ReservationDraft>({
    timeSlot: null,
    partners: []
  });

  draftReservation = this.draftSignal.asReadonly();

  constructor(
    private supabase: SupabaseService,
    private toastService: ToastService,
    private slotGenerator: SlotGeneratorService
  ) { }

  updateDraftTimeSlot(slot: TimeSlot | null): void {
    this.draftSignal.update(state => ({ ...state, timeSlot: slot }));
  }

  updateDraftPartners(partners: Member[]): void {
    this.draftSignal.update(state => ({ ...state, partners: partners }));
  }

  clearDraft(): void {
    this.draftSignal.set({ timeSlot: null, partners: [] });
  }

  /**
   * Get upcoming reservations for a member
   * Filters reservations to only include future time slots
   * Sorts chronologically with nearest reservation first
   */
  getUpcomingReservations(memberId: string): Observable<Reservation[]> {
    return from(
      this.supabase.client
        .from('reservations')
        .select('*')
        .eq('member_id', memberId)
        .order('date', { ascending: true })
        .order('start_time', { ascending: true })
    ).pipe(
      map((response) => {
        const reservations = unwrapSupabaseArrayResponse(response);
        const futureReservations = this.filterFutureReservations(reservations);

        return futureReservations.map((reservation: DatabaseReservation) => this.mapToReservation(reservation));
      }),
      catchError(
        createServiceErrorHandler(
          'Error fetching upcoming reservations:',
          this.toastService,
          'Failed to load reservations. Please try again.',
          'Failed to fetch upcoming reservations'
        )
      )
    );
  }

  /**
   * Get upcoming reservations with full details (court, partners)
   * Returns data formatted for display in the UI
   */
  getUpcomingReservationsWithDetails(memberId: string): Observable<ReservationWithDetails[]> {
    return from(
      this.supabase.client
        .from('reservations')
        .select(`
          *,
          courts (
            id,
            club_id,
            name,
            surface,
            created_at
          ),
          members!reservations_member_id_fkey (
            id,
            club_id,
            name,
            email,
            created_at
          ),
          reservation_partners (
            members (
              id,
              club_id,
              name,
              email,
              created_at
            )
          )
        `)
        .eq('member_id', memberId)
    ).pipe(
      map((response) => {
        const reservations = unwrapSupabaseArrayResponse(response);
        const futureReservations = this.filterFutureReservations(reservations);

        futureReservations.sort((a: DatabaseReservationWithDetails, b: DatabaseReservationWithDetails) => {
          const dateA = a.date;
          const dateB = b.date;

          if (dateA !== dateB) {
            return dateA.localeCompare(dateB);
          }

          return a.start_time.localeCompare(b.start_time);
        });

        return futureReservations.map((reservation: DatabaseReservationWithDetails) => this.mapToReservationWithDetails(reservation));
      }),
      catchError(
        createServiceErrorHandler(
          'Error fetching upcoming reservations with details:',
          this.toastService,
          'Failed to load reservations. Please try again.',
          'Failed to fetch upcoming reservations'
        )
      )
    );
  }

  /**
   * Get available time slots for a date range
   * Generates slots dynamically and filters out booked reservations
   */
  getAvailableTimeSlots(startDate: Date, endDate: Date, courtIds: string[]): Observable<TimeSlot[]> {
    const startDateStr = startDate.toISOString().split('T')[0];
    const endDateStr = endDate.toISOString().split('T')[0];

    const generationRequests = courtIds.map(courtId =>
      this.slotGenerator.generateSlots({
        courtId,
        startDate: startDateStr,
        endDate: endDateStr
      })
    );

    return (generationRequests.length > 0 ? forkJoin(generationRequests) : of([])).pipe(
      map((results: GeneratedTimeSlot[][]) => results.flat()),
      switchMap((generatedSlots: GeneratedTimeSlot[]) => {
        return from(
          this.supabase.client
            .from('reservations')
            .select('court_id, date, start_time, end_time')
            .gte('date', startDateStr)
            .lte('date', endDateStr)
        ).pipe(
          map((response) => {
            const reservations = unwrapSupabaseArrayResponse(response).map((r: DatabaseReservationTimeInfo) => ({
              courtId: r.court_id,
              date: r.date,
              startTime: r.start_time,
              endTime: r.end_time
            }));

            const availableSlots = this.filterAvailableSlots(generatedSlots, reservations);

            return availableSlots.map(slot => this.mapGeneratedSlotToTimeSlot(slot));
          })
        );
      }),
      catchError(
        createServiceErrorHandler(
          'Error fetching available time slots:',
          this.toastService,
          'Failed to load available time slots. Please try again.',
          'Failed to fetch available time slots'
        )
      )
    );
  }

  /**
   * Filter out booked slots from generated slots
   * Returns only slots that don't overlap with existing reservations
   */
  private filterAvailableSlots(
    generatedSlots: GeneratedTimeSlot[],
    reservations: Array<{ courtId: string; date: string; startTime: string; endTime: string }>
  ): GeneratedTimeSlot[] {
    return generatedSlots.filter(slot => !this.hasOverlap(slot, reservations));
  }

  /**
   * Check if a slot overlaps with any existing reservation
   *
   * Overlap logic:
   * Two time ranges [A, B] and [C, D] overlap if:
   *   A < D AND B > C
   *
   * In our context:
   * - slot.startTime < reservation.endTime AND slot.endTime > reservation.startTime
   *
   * Examples of overlaps:
   * - slot: 09:00-10:00, reservation: 09:30-10:30 (partial overlap)
   * - slot: 09:00-11:00, reservation: 09:30-10:30 (slot contains reservation)
   * - slot: 09:30-10:30, reservation: 09:00-11:00 (reservation contains slot)
   * - slot: 09:00-10:00, reservation: 10:00-11:00 (end equals start - NO overlap, edge case)
   *
   * Prerequisites:
   * - Same court (different courts don't conflict)
   * - Same date (different dates don't conflict)
   */
  private hasOverlap(
    slot: GeneratedTimeSlot,
    reservations: Array<{ courtId: string; date: string; startTime: string; endTime: string }>
  ): boolean {
    return reservations.some(reservation => {
      if (reservation.courtId !== slot.courtId.toString() || reservation.date !== slot.date) {
        return false;
      }

      return slot.startTime < reservation.endTime && slot.endTime > reservation.startTime;
    });
  }

  private getCurrentDateContext(): { today: string; currentTime: string } {
    const now = new Date();
    return {
      today: now.toISOString().split('T')[0],
      currentTime: now.toTimeString().split(' ')[0].substring(0, 5)
    };
  }

  private isReservationInFuture(
    slotDate: string,
    slotStartTime: string,
    context: { today: string; currentTime: string }
  ): boolean {
    const { today, currentTime } = context;

    if (slotDate > today) {
      return true;
    }

    if (slotDate === today) {
      return slotStartTime > currentTime;
    }

    return false;
  }

  private filterFutureReservations<T extends { date: string; start_time: string }>(reservations: T[]): T[] {
    const context = this.getCurrentDateContext();
    return reservations.filter((reservation) =>
      this.isReservationInFuture(reservation.date, reservation.start_time, context)
    );
  }

  /**
   * Map GeneratedTimeSlot to TimeSlot domain model
   * Note: Generated slots don't have IDs, so we create a synthetic ID
   */
  private mapGeneratedSlotToTimeSlot(slot: GeneratedTimeSlot): TimeSlot {
    return {
      id: `${slot.courtId}-${slot.date}-${slot.startTime}`, // Synthetic ID
      courtId: slot.courtId.toString(),
      date: new Date(slot.date),
      startTime: slot.startTime,
      endTime: slot.endTime,
      createdAt: new Date() // Not applicable for generated slots
    };
  }

  /**
   * Create a new reservation with validation
   * Validates business rules before creating the reservation
   * Adds partners to the reservation if provided
   */
  async createReservation(request: CreateReservationRequest): Promise<ReservationResult> {
    try {
      const validation = await this.validateReservation(request);
      if (!validation.valid) {
        const errorMessage = validation.errors.join(', ');
        this.toastService.error(errorMessage);
        return {
          success: false,
          error: errorMessage
        };
      }

      const { data: reservation, error: reservationError } = await this.supabase.client
        .from('reservations')
        .insert({
          member_id: request.memberId,
          court_id: request.courtId,
          date: request.date,
          start_time: request.startTime,
          end_time: request.endTime
        })
        .select()
        .single();

      if (reservationError) {
        if (reservationError.code === '23505') {
          const errorMessage = 'This time slot is no longer available. Please select another time.';
          this.toastService.error(errorMessage);
          return {
            success: false,
            error: errorMessage
          };
        }

        this.toastService.error('Failed to create reservation. Please try again.');
        return {
          success: false,
          error: reservationError.message
        };
      }

      if (request.partnerIds.length > 0) {
        const partnerRecords = request.partnerIds.map(partnerId => ({
          reservation_id: reservation.id,
          member_id: partnerId
        }));

        const { error: partnersError } = await this.supabase.client
          .from('reservation_partners')
          .insert(partnerRecords);

        if (partnersError) {
          await this.supabase.client
            .from('reservations')
            .delete()
            .eq('id', reservation.id);

          const errorMessage = 'Failed to add partners to reservation';
          this.toastService.error(errorMessage);
          return {
            success: false,
            error: errorMessage
          };
        }
      }

      this.toastService.success('Reservation created successfully!');
      return {
        success: true,
        reservationId: reservation.id
      };
    } catch (error) {
      console.error('Error creating reservation:', error);
      const errorMessage = 'An unexpected error occurred while creating the reservation';
      this.toastService.error(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Cancel a reservation
   * Deletes the reservation and all associated partners
   */
  async cancelReservation(reservationId: string): Promise<CancelReservationResult> {
    try {
      const { error: partnersError } = await this.supabase.client
        .from('reservation_partners')
        .delete()
        .eq('reservation_id', reservationId);

      if (partnersError) {
        const errorMessage = 'Failed to cancel reservation. Please try again.';
        this.toastService.error(errorMessage);
        return {
          success: false,
          error: errorMessage
        };
      }

      const { error: reservationError } = await this.supabase.client
        .from('reservations')
        .delete()
        .eq('id', reservationId);

      if (reservationError) {
        const errorMessage = 'Failed to cancel reservation. Please try again.';
        this.toastService.error(errorMessage);
        return {
          success: false,
          error: errorMessage
        };
      }

      this.toastService.success('Reservation cancelled successfully!');
      return {
        success: true
      };
    } catch (error) {
      console.error('Error cancelling reservation:', error);
      const errorMessage = 'An unexpected error occurred while cancelling the reservation';
      this.toastService.error(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Add partners to an existing reservation
   * Validates that partners are club members before adding
   */
  async addPartnersToReservation(reservationId: string, partnerIds: string[]): Promise<ReservationResult> {
    try {
      if (partnerIds.length === 0) {
        return {
          success: true,
          reservationId
        };
      }

      const { data: partners, error: partnersError } = await this.supabase.client
        .from('members')
        .select('id')
        .in('id', partnerIds);

      if (partnersError || !partners || partners.length !== partnerIds.length) {
        const errorMessage = 'One or more selected partners could not be found. Please try again.';
        this.toastService.error(errorMessage);
        return {
          success: false,
          error: errorMessage
        };
      }

      const partnerRecords = partnerIds.map(partnerId => ({
        reservation_id: reservationId,
        member_id: partnerId
      }));

      const { error: insertError } = await this.supabase.client
        .from('reservation_partners')
        .insert(partnerRecords);

      if (insertError) {
        const errorMessage = 'Failed to add partners to reservation';
        this.toastService.error(errorMessage);
        return {
          success: false,
          error: errorMessage
        };
      }

      this.toastService.success('Partners added successfully!');
      return {
        success: true,
        reservationId
      };
    } catch (error) {
      console.error('Error adding partners to reservation:', error);
      const errorMessage = 'An unexpected error occurred while adding partners';
      this.toastService.error(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Remove a partner from a reservation
   */
  async removePartnerFromReservation(reservationId: string, partnerId: string): Promise<ReservationResult> {
    try {
      const { error } = await this.supabase.client
        .from('reservation_partners')
        .delete()
        .eq('reservation_id', reservationId)
        .eq('member_id', partnerId);

      if (error) {
        const errorMessage = 'Failed to remove partner from reservation';
        this.toastService.error(errorMessage);
        return {
          success: false,
          error: errorMessage
        };
      }

      this.toastService.success('Partner removed successfully!');
      return {
        success: true,
        reservationId
      };
    } catch (error) {
      console.error('Error removing partner from reservation:', error);
      const errorMessage = 'An unexpected error occurred while removing partner';
      this.toastService.error(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Get partners for a specific reservation
   */
  getReservationPartners(reservationId: string): Observable<Member[]> {
    return from(
      this.supabase.client
        .from('reservation_partners')
        .select(`
          members (
            id,
            club_id,
            name,
            email,
            created_at
          )
        `)
        .eq('reservation_id', reservationId)
    ).pipe(
      map((response) => {
        const data = unwrapSupabaseArrayResponse(response) as unknown as DatabaseReservationPartnerWithMember[];
        return data.map((rp) => {
          const member = rp.members;
          return {
            id: member.id,
            clubId: member.club_id,
            name: member.name,
            email: member.email,
            createdAt: new Date(member.created_at)
          };
        });
      }),
      catchError(
        createServiceErrorHandler(
          'Error fetching reservation partners:',
          this.toastService,
          'Failed to load partners. Please try again.',
          'Failed to fetch reservation partners'
        )
      )
    );
  }

  /**
   * Validate reservation before creation
   *
   * Validation rules (in order of execution):
   * 1. Required fields: Member, court, date, times
   * 2. Time range: Start must be before end
   * 3. Court: Must exist and be within business hours
   * 4. Future time: Cannot book in the past
   * 5. Overlap: Cannot conflict with existing reservations
   * 6. Partners: All IDs must be valid members
   */
  async validateReservation(request: CreateReservationRequest): Promise<ValidationResult> {
    const errors: string[] = [];

    if (!request.memberId || request.memberId.trim() === '') {
      errors.push('Member must be authenticated');
    }

    if (!request.courtId) {
      errors.push('Court ID is required');
    }
    if (!request.date) {
      errors.push('Date is required');
    }
    if (!request.startTime) {
      errors.push('Start time is required');
    }
    if (!request.endTime) {
      errors.push('End time is required');
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    if (request.startTime >= request.endTime) {
      errors.push('Start time must be before end time');
    }

    const { data: court, error: courtError } = await this.supabase.client
      .from('courts')
      .select('id, open_time, close_time')
      .eq('id', request.courtId)
      .single();

    if (courtError || !court) {
      errors.push('Court does not exist');
      return { valid: false, errors };
    }

    const openTime = court.open_time || '08:00';
    const closeTime = court.close_time || '22:00';

    if (request.startTime < openTime || request.endTime > closeTime) {
      errors.push(`Reservation time must be within business hours (${openTime} - ${closeTime})`);
    }

    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = now.toTimeString().split(' ')[0].substring(0, 5);

    const isFuture = request.date > today || (request.date === today && request.startTime > currentTime);

    if (!isFuture) {
      errors.push('Cannot reserve a time slot in the past. Please select a future time.');
    }

    const { data: overlappingReservations, error: overlapError } = await this.supabase.client
      .from('reservations')
      .select('id, start_time, end_time')
      .eq('court_id', request.courtId)
      .eq('date', request.date);

    if (overlapError) {
      errors.push('Failed to check for overlapping reservations');
      return { valid: false, errors };
    }

    const hasOverlap = overlappingReservations.some((reservation: { start_time: string; end_time: string }) => {
      return request.startTime < reservation.end_time && request.endTime > reservation.start_time;
    });

    if (hasOverlap) {
      errors.push('This time slot overlaps with an existing reservation. Please select another time.');
    }

    if (request.partnerIds.length > 0) {
      const { data: partners, error: partnersError } = await this.supabase.client
        .from('members')
        .select('id')
        .in('id', request.partnerIds);

      if (partnersError || !partners || partners.length !== request.partnerIds.length) {
        errors.push('One or more selected partners could not be found. Please try again.');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Map database record to Reservation domain model
   */
  private mapToReservation(data: DatabaseReservation): Reservation {
    return {
      id: data.id,
      memberId: data.member_id,
      courtId: data.court_id,
      date: data.date,
      startTime: data.start_time,
      endTime: data.end_time,
      createdAt: new Date(data.created_at)
    };
  }

  /**
   * Map database record to ReservationWithDetails domain model
   */
  private mapToReservationWithDetails(data: DatabaseReservationWithDetails): ReservationWithDetails {
    const court = data.courts;
    const member = data.members;
const partners = data.reservation_partners?.map((rp: { members: DatabaseMember }) => {
      return {
        id: rp.members.id,
        clubId: rp.members.club_id,
        name: rp.members.name,
        email: rp.members.email,
        createdAt: new Date(rp.members.created_at)
      };
    }) || [];

    return {
      id: data.id,
      member: {
        id: member.id,
        clubId: member.club_id,
        name: member.name,
        email: member.email,
        createdAt: new Date(member.created_at)
      },
      court: {
        id: court.id,
        clubId: court.club_id,
        name: court.name,
        surface: court.surface,
        createdAt: new Date(court.created_at)
      },
      date: data.date,
      startTime: data.start_time,
      endTime: data.end_time,
      partners,
      createdAt: new Date(data.created_at)
    };
  }

}
