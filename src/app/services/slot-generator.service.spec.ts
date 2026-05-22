import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SlotGeneratorService, SlotGenerationRequest } from './slot-generator.service';
import { ConfigService } from './config.service';
import { of } from 'rxjs';
import { firstValueFrom } from 'rxjs';

describe('SlotGeneratorService', () => {
  let service: SlotGeneratorService;

  const defaultConfig = {
    defaultSlotDuration: 60,
    defaultOpenTime: '08:00',
    defaultCloseTime: '22:00',
    minimumBookingWindow: 0,
  };

  beforeEach(() => {
    const configServiceMock = {
      getConfig: vi.fn().mockReturnValue(of(defaultConfig)),
    } as unknown as ConfigService;

    service = new SlotGeneratorService(configServiceMock);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('generateSlots', () => {
    it('should generate slots for a single day', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);
      const dateStr = futureDate.toISOString().split('T')[0];

      const request: SlotGenerationRequest = {
        courtId: 'court-1',
        startDate: dateStr,
        endDate: dateStr,
      };

      const slots = await firstValueFrom(service.generateSlots(request));

      expect(slots!.length).toBe(14);
      expect(slots![0]).toEqual({
        courtId: 'court-1',
        date: dateStr,
        startTime: '08:00',
        endTime: '09:00',
      });
      expect(slots![13]).toEqual({
        courtId: 'court-1',
        date: dateStr,
        startTime: '21:00',
        endTime: '22:00',
      });
    });

    it('should generate slots for multiple days', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);
      const dateStr1 = futureDate.toISOString().split('T')[0];
      futureDate.setDate(futureDate.getDate() + 1);
      const dateStr2 = futureDate.toISOString().split('T')[0];

      const request: SlotGenerationRequest = {
        courtId: 'court-1',
        startDate: dateStr1,
        endDate: dateStr2,
      };

      const slots = await firstValueFrom(service.generateSlots(request));

      expect(slots!.length).toBe(28);
      expect(slots!.filter(s => s.date === dateStr1).length).toBe(14);
      expect(slots!.filter(s => s.date === dateStr2).length).toBe(14);
    });

    it('should use custom slot duration', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);
      const dateStr = futureDate.toISOString().split('T')[0];

      const request: SlotGenerationRequest = {
        courtId: 'court-1',
        startDate: dateStr,
        endDate: dateStr,
        slotDuration: 30,
      };

      const slots = await firstValueFrom(service.generateSlots(request));

      expect(slots!.length).toBe(28);
      expect(slots![0].endTime).toBe('08:30');
    });

    it('should use custom open and close times', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);
      const dateStr = futureDate.toISOString().split('T')[0];

      const request: SlotGenerationRequest = {
        courtId: 'court-1',
        startDate: dateStr,
        endDate: dateStr,
        openTime: '10:00',
        closeTime: '14:00',
      };

      const slots = await firstValueFrom(service.generateSlots(request));

      expect(slots!.length).toBe(4);
      expect(slots![0].startTime).toBe('10:00');
      expect(slots![3].endTime).toBe('14:00');
    });
  });

  describe('generateSlotsForDay', () => {
    it('should generate correct number of slots', () => {
      const slots = service.generateSlotsForDay(
        'court-1',
        '2025-01-15',
        '08:00',
        '12:00',
        60
      );

      expect(slots.length).toBe(4);
    });

    it('should generate slots with correct times', () => {
      const slots = service.generateSlotsForDay(
        'court-1',
        '2025-01-15',
        '09:00',
        '11:00',
        30
      );

      expect(slots[0]).toEqual({
        courtId: 'court-1',
        date: '2025-01-15',
        startTime: '09:00',
        endTime: '09:30',
      });
      expect(slots[3]).toEqual({
        courtId: 'court-1',
        date: '2025-01-15',
        startTime: '10:30',
        endTime: '11:00',
      });
    });

    it('should not create partial slots', () => {
      const slots = service.generateSlotsForDay(
        'court-1',
        '2025-01-15',
        '08:00',
        '09:30',
        60
      );

      expect(slots.length).toBe(1);
      expect(slots[0].endTime).toBe('09:00');
    });
  });

  describe('isSlotBookable', () => {
    it('should return true for future slots', () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);
      const dateStr = futureDate.toISOString().split('T')[0];

      const slot = {
        courtId: 'court-1',
        date: dateStr,
        startTime: '10:00',
        endTime: '11:00',
      };

      expect(service.isSlotBookable(slot, 60)).toBe(true);
    });

    it('should return false for past slots', () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      const dateStr = pastDate.toISOString().split('T')[0];

      const slot = {
        courtId: 'court-1',
        date: dateStr,
        startTime: '10:00',
        endTime: '11:00',
      };

      expect(service.isSlotBookable(slot, 0)).toBe(false);
    });

    it('should return false for slots within minimum booking window', () => {
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      const hours = now.getHours().toString().padStart(2, '0');
      const mins = now.getMinutes().toString().padStart(2, '0');
      const timeStr = `${hours}:${mins}`;

      const slot = {
        courtId: 'court-1',
        date: dateStr,
        startTime: timeStr,
        endTime: `${(parseInt(hours) + 1).toString().padStart(2, '0')}:${mins}`,
      };

      expect(service.isSlotBookable(slot, 120)).toBe(false);
    });
  });
});
