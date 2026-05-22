import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ConfigService } from './config.service';

const MS_PER_MINUTE = 60 * 1000;

export interface TimeSlot {
  courtId: string;
  date: string;
  startTime: string;
  endTime: string;
}

export interface SlotGenerationRequest {
  courtId: string;
  startDate: string;
  endDate: string;
  slotDuration?: number;
  openTime?: string;
  closeTime?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SlotGeneratorService {
  constructor(private configService: ConfigService) { }

  /**
   * Generate all possible slots for a date range
   * Uses configuration for business hours and slot duration unless overridden
   */
  generateSlots(request: SlotGenerationRequest): Observable<TimeSlot[]> {
    return this.configService.getConfig().pipe(
      map(config => {
        const slotDuration = request.slotDuration ?? config.defaultSlotDuration;
        const openTime = request.openTime ?? config.defaultOpenTime;
        const closeTime = request.closeTime ?? config.defaultCloseTime;

        const slots: TimeSlot[] = [];
        const startDate = new Date(request.startDate);
        const endDate = new Date(request.endDate);

        for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
          const dateStr = this.formatDate(date);
          const daySlots = this.generateSlotsForDay(
            request.courtId,
            dateStr,
            openTime,
            closeTime,
            slotDuration
          );
          slots.push(...daySlots);
        }

        return slots.filter(slot => this.isSlotBookable(slot, config.minimumBookingWindow));
      })
    );
  }

  /**
   * Generate slots for a single day
   * Creates time slots from openTime to closeTime with the specified duration
   */
  generateSlotsForDay(
    courtId: string,
    date: string,
    openTime: string,
    closeTime: string,
    slotDuration: number
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];

    const openMinutes = this.timeToMinutes(openTime);
    const closeMinutes = this.timeToMinutes(closeTime);

    let currentMinutes = openMinutes;

    while (currentMinutes + slotDuration <= closeMinutes) {
      const startTime = this.minutesToTime(currentMinutes);
      const endTime = this.minutesToTime(currentMinutes + slotDuration);

      slots.push({
        courtId,
        date,
        startTime,
        endTime
      });

      currentMinutes += slotDuration;
    }

    return slots;
  }

  /**
   * Check if a slot is bookable (not in the past and outside minimum booking window)
   *
   * Business logic:
   * - A slot is bookable if its start time is at least `minimumBookingWindow` minutes in the future
   * - This prevents last-minute bookings and gives staff time to prepare
   * - Example: If minimumBookingWindow is 60 minutes, and it's 2:30 PM now,
   *   then the earliest bookable slot would be 3:30 PM or later
   */
  isSlotBookable(slot: TimeSlot, minimumBookingWindow: number): boolean {
    const now = new Date();
    const slotDateTime = this.parseSlotDateTime(slot);

    const minimumBookableTime = new Date(now.getTime() + minimumBookingWindow * MS_PER_MINUTE);

    return slotDateTime >= minimumBookableTime;
  }

  /**
   * Parse slot date and start time into a Date object
   */
  private parseSlotDateTime(slot: TimeSlot): Date {
    const [year, month, day] = slot.date.split('-').map(Number);
    const [hours, minutes] = slot.startTime.split(':').map(Number);
    return new Date(year, month - 1, day, hours, minutes);
  }

  /**
   * Convert time string (HH:MM) to minutes since midnight
   */
  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Convert minutes since midnight to time string (HH:MM)
   */
  private minutesToTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  }

  /**
   * Format Date object to ISO date string (YYYY-MM-DD)
   */
  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
