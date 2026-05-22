import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReservationService } from './reservation.service';
import { SupabaseService } from './supabase.service';
import { ToastService } from './toast.service';
import { SlotGeneratorService } from './slot-generator.service';
import { of } from 'rxjs';

interface TestTimeSlot {
  courtId: number | string;
  date: string;
  startTime: string;
  endTime: string;
}

describe('ReservationService', () => {
  let service: ReservationService;
  let supabaseService: SupabaseService;
  let toastService: ToastService;
  let slotGeneratorService: SlotGeneratorService;

  beforeEach(() => {
    const mockClient = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    };

    supabaseService = {
      client: mockClient
    } as unknown as SupabaseService;

    toastService = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn()
    } as unknown as ToastService;

    slotGeneratorService = {
      generateSlots: vi.fn().mockReturnValue(of([]))
    } as unknown as SlotGeneratorService;

    service = new ReservationService(supabaseService, toastService, slotGeneratorService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should have getUpcomingReservations method', () => {
    expect(service.getUpcomingReservations).toBeDefined();
  });

  it('should have getAvailableTimeSlots method', () => {
    expect(service.getAvailableTimeSlots).toBeDefined();
  });

  it('should have createReservation method', () => {
    expect(service.createReservation).toBeDefined();
  });

  it('should have validateReservation method', () => {
    expect(service.validateReservation).toBeDefined();
  });

  it('should have addPartnersToReservation method', () => {
    expect(service.addPartnersToReservation).toBeDefined();
  });

  it('should have removePartnerFromReservation method', () => {
    expect(service.removePartnerFromReservation).toBeDefined();
  });

  it('should have getReservationPartners method', () => {
    expect(service.getReservationPartners).toBeDefined();
  });

  describe('filterAvailableSlots', () => {
    it('should return all slots when no reservations exist', () => {
      const generatedSlots: TestTimeSlot[] = [
        { courtId: 1, date: '2025-01-28', startTime: '09:00', endTime: '10:00' },
        { courtId: 1, date: '2025-01-28', startTime: '10:00', endTime: '11:00' }
      ];
      const reservations: TestTimeSlot[] = [];

      const result = (service as unknown as { filterAvailableSlots: (slots: TestTimeSlot[], res: TestTimeSlot[]) => TestTimeSlot[] }).filterAvailableSlots(generatedSlots, reservations);

      expect(result).toHaveLength(2);
      expect(result).toEqual(generatedSlots);
    });

    it('should filter out slots that overlap with reservations', () => {
      const generatedSlots = [
        { courtId: 1, date: '2025-01-28', startTime: '09:00', endTime: '10:00' },
        { courtId: 1, date: '2025-01-28', startTime: '10:00', endTime: '11:00' },
        { courtId: 1, date: '2025-01-28', startTime: '11:00', endTime: '12:00' }
      ];
      const reservations = [
        { courtId: '1', date: '2025-01-28', startTime: '10:00', endTime: '11:00' }
      ];

      const result = (service as unknown as { filterAvailableSlots: (slots: TestTimeSlot[], res: TestTimeSlot[]) => TestTimeSlot[] }).filterAvailableSlots(generatedSlots, reservations);

      expect(result).toHaveLength(2);
      expect(result[0].startTime).toBe('09:00');
      expect(result[1].startTime).toBe('11:00');
    });

    it('should handle multiple reservations', () => {
      const generatedSlots: TestTimeSlot[] = [
        { courtId: 1, date: '2025-01-28', startTime: '09:00', endTime: '10:00' },
        { courtId: 1, date: '2025-01-28', startTime: '10:00', endTime: '11:00' },
        { courtId: 1, date: '2025-01-28', startTime: '11:00', endTime: '12:00' },
        { courtId: 1, date: '2025-01-28', startTime: '12:00', endTime: '13:00' }
      ];
      const reservations: TestTimeSlot[] = [
        { courtId: '1', date: '2025-01-28', startTime: '09:00', endTime: '10:00' },
        { courtId: '1', date: '2025-01-28', startTime: '11:00', endTime: '12:00' }
      ];

      const result = (service as unknown as { filterAvailableSlots: (slots: TestTimeSlot[], res: TestTimeSlot[]) => TestTimeSlot[] }).filterAvailableSlots(generatedSlots, reservations);

      expect(result).toHaveLength(2);
      expect(result[0].startTime).toBe('10:00');
      expect(result[1].startTime).toBe('12:00');
    });
  });

  describe('hasOverlap', () => {
    it('should return false when slot and reservation are on different courts', () => {
      const slot: TestTimeSlot = { courtId: 1, date: '2025-01-28', startTime: '09:00', endTime: '10:00' };
      const reservations: TestTimeSlot[] = [
        { courtId: '2', date: '2025-01-28', startTime: '09:00', endTime: '10:00' }
      ];

      const result = (service as unknown as { hasOverlap: (s: TestTimeSlot, res: TestTimeSlot[]) => boolean }).hasOverlap(slot, reservations);

      expect(result).toBe(false);
    });

    it('should return false when slot and reservation are on different dates', () => {
      const slot: TestTimeSlot = { courtId: 1, date: '2025-01-28', startTime: '09:00', endTime: '10:00' };
      const reservations: TestTimeSlot[] = [
        { courtId: '1', date: '2025-01-29', startTime: '09:00', endTime: '10:00' }
      ];

      const result = (service as unknown as { hasOverlap: (s: TestTimeSlot, res: TestTimeSlot[]) => boolean }).hasOverlap(slot, reservations);

      expect(result).toBe(false);
    });

    it('should return true when slot exactly matches reservation', () => {
      const slot: TestTimeSlot = { courtId: 1, date: '2025-01-28', startTime: '09:00', endTime: '10:00' };
      const reservations: TestTimeSlot[] = [
        { courtId: '1', date: '2025-01-28', startTime: '09:00', endTime: '10:00' }
      ];

      const result = (service as unknown as { hasOverlap: (s: TestTimeSlot, res: TestTimeSlot[]) => boolean }).hasOverlap(slot, reservations);

      expect(result).toBe(true);
    });

    it('should return true when slot starts during reservation', () => {
      const slot: TestTimeSlot = { courtId: 1, date: '2025-01-28', startTime: '09:30', endTime: '10:30' };
      const reservations: TestTimeSlot[] = [
        { courtId: '1', date: '2025-01-28', startTime: '09:00', endTime: '10:00' }
      ];

      const result = (service as unknown as { hasOverlap: (s: TestTimeSlot, res: TestTimeSlot[]) => boolean }).hasOverlap(slot, reservations);

      expect(result).toBe(true);
    });

    it('should return true when slot ends during reservation', () => {
      const slot: TestTimeSlot = { courtId: 1, date: '2025-01-28', startTime: '08:30', endTime: '09:30' };
      const reservations: TestTimeSlot[] = [
        { courtId: '1', date: '2025-01-28', startTime: '09:00', endTime: '10:00' }
      ];

      const result = (service as unknown as { hasOverlap: (s: TestTimeSlot, res: TestTimeSlot[]) => boolean }).hasOverlap(slot, reservations);

      expect(result).toBe(true);
    });

    it('should return true when slot completely contains reservation', () => {
      const slot: TestTimeSlot = { courtId: 1, date: '2025-01-28', startTime: '08:00', endTime: '11:00' };
      const reservations: TestTimeSlot[] = [
        { courtId: '1', date: '2025-01-28', startTime: '09:00', endTime: '10:00' }
      ];

      const result = (service as unknown as { hasOverlap: (s: TestTimeSlot, res: TestTimeSlot[]) => boolean }).hasOverlap(slot, reservations);

      expect(result).toBe(true);
    });

    it('should return false when slot is before reservation', () => {
      const slot: TestTimeSlot = { courtId: 1, date: '2025-01-28', startTime: '08:00', endTime: '09:00' };
      const reservations: TestTimeSlot[] = [
        { courtId: '1', date: '2025-01-28', startTime: '09:00', endTime: '10:00' }
      ];

      const result = (service as unknown as { hasOverlap: (s: TestTimeSlot, res: TestTimeSlot[]) => boolean }).hasOverlap(slot, reservations);

      expect(result).toBe(false);
    });

    it('should return false when slot is after reservation', () => {
      const slot: TestTimeSlot = { courtId: 1, date: '2025-01-28', startTime: '10:00', endTime: '11:00' };
      const reservations: TestTimeSlot[] = [
        { courtId: '1', date: '2025-01-28', startTime: '09:00', endTime: '10:00' }
      ];

      const result = (service as unknown as { hasOverlap: (s: TestTimeSlot, res: TestTimeSlot[]) => boolean }).hasOverlap(slot, reservations);

      expect(result).toBe(false);
    });
  });

  describe('draft reservation', () => {
    it('should initialize with empty draft', () => {
      const draft = service.draftReservation();
      expect(draft.timeSlot).toBeNull();
      expect(draft.partners).toEqual([]);
    });

    it('should update draft time slot', () => {
      const mockSlot = {
        id: '1',
        courtId: 'court-1',
        date: new Date(),
        startTime: '09:00',
        endTime: '10:00',
        createdAt: new Date()
      };

      service.updateDraftTimeSlot(mockSlot);
      expect(service.draftReservation().timeSlot).toEqual(mockSlot);
    });

    it('should update draft partners', () => {
      const mockPartners = [
        { id: '1', clubId: 'club-1', name: 'John', email: 'john@test.com', createdAt: new Date() }
      ];

      service.updateDraftPartners(mockPartners);
      expect(service.draftReservation().partners).toEqual(mockPartners);
    });

    it('should clear draft', () => {
      service.updateDraftTimeSlot({
        id: '1',
        courtId: 'court-1',
        date: new Date(),
        startTime: '09:00',
        endTime: '10:00',
        createdAt: new Date()
      });
      service.updateDraftPartners([{ id: '1', clubId: 'club-1', name: 'John', email: 'john@test.com', createdAt: new Date() }]);

      service.clearDraft();
      expect(service.draftReservation().timeSlot).toBeNull();
      expect(service.draftReservation().partners).toEqual([]);
    });
  });
});
