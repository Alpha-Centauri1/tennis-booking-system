import { Component, computed, output, resource, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ReservationService } from '../../services/reservation.service';
import { CourtService } from '../../services/court.service';
import { AuthService } from '../../services/auth.service';
import { TimeSlot, Court } from '../../models';
import { TimelineComponent } from '../timeline/timeline.component';

@Component({
  selector: 'app-time-slot-selection',
  standalone: true,
  imports: [CommonModule, TimelineComponent],
  templateUrl: './time-slot-selection.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TimeSlotSelectionComponent {
  timeSlotSelected = output<TimeSlot>();

  selectedSlot = signal<TimeSlot | null>(null);
  selectedDate = signal<Date>(new Date());

  private readonly courtsResource = resource<Court[], { clubId: string } | undefined>({
    params: () => {
      const currentMember = this.authService.currentMember();
      return currentMember ? { clubId: currentMember.clubId } : undefined;
    },
    loader: async ({ params }) => firstValueFrom(this.courtService.getCourts(params.clubId)),
    defaultValue: []
  });

  private readonly timeSlotsResource = resource<
    TimeSlot[],
    { date: string; courtIds: string[] } | undefined
  >({
    params: () => {
      const currentMember = this.authService.currentMember();
      if (!currentMember) {
        return undefined;
      }

      if (this.courtsResource.isLoading() || this.courtsResource.error()) {
        return undefined;
      }

      const date = this.selectedDate().toISOString().split('T')[0];
      const courtIds = this.courtsResource.value().map((court) => court.id);
      return { date, courtIds };
    },
    loader: async ({ params }) => {
      if (params.courtIds.length === 0) {
        return [];
      }

      const start = new Date(params.date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(params.date);
      end.setHours(23, 59, 59, 999);

      return firstValueFrom(
        this.reservationService.getAvailableTimeSlots(start, end, params.courtIds)
      );
    },
    defaultValue: []
  });

  readonly courts = computed(() => this.courtsResource.value());
  readonly timeSlots = computed(() => this.timeSlotsResource.value());
  readonly loading = computed(() => this.courtsResource.isLoading() || this.timeSlotsResource.isLoading());
  readonly error = computed<string | null>(() => {
    if (!this.authService.currentMember()) {
      return 'You must be logged in.';
    }

    if (this.courtsResource.error()) {
      return 'Failed to load courts.';
    }

    if (this.timeSlotsResource.error()) {
      return 'Failed to load time slots.';
    }

    return null;
  });

  constructor(
    private reservationService: ReservationService,
    private courtService: CourtService,
    private authService: AuthService
  ) {
    this.selectedSlot.set(this.reservationService.draftReservation().timeSlot);
  }

  onDateChanged(newDate: Date): void {
    this.selectedDate.set(newDate);
    this.selectedSlot.set(null); // Clear selection on date change
  }

  onSlotSelected(slot: TimeSlot): void {
    this.selectedSlot.set(slot);
    this.timeSlotSelected.emit(slot);
  }
}
