import { Component, input, output, signal, computed, resource, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FormatDatePipe, FormatTimePipe } from '../../pipes';
import { ReservationService } from '../../services/reservation.service';
import { CourtService } from '../../services/court.service';
import { AuthService } from '../../services/auth.service';
import { TimeSlot, Member, Court } from '../../models';
import { TimeSlotDisplay } from '../../models';

@Component({
  selector: 'app-confirmation',
  standalone: true,
  imports: [CommonModule, FormatDatePipe, FormatTimePipe],
  templateUrl: './confirmation.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConfirmationComponent {
  timeSlot = input.required<TimeSlot>();
  partners = input<Member[]>([]);
  reservationCreated = output<string>();

  submitting = signal<boolean>(false);
  private submitError = signal<string | null>(null);

  private readonly courtResource = resource<Court | null, { courtId: string }>({
    params: () => ({ courtId: this.timeSlot().courtId }),
    loader: async ({ params }) => firstValueFrom(this.courtService.getCourt(params.courtId)),
    defaultValue: null
  });

  readonly court = computed(() => this.courtResource.value());
  readonly loading = computed(() => this.courtResource.isLoading());
  readonly error = computed<string | null>(() => {
    if (this.submitError()) {
      return this.submitError();
    }

    return this.courtResource.error() ? 'Failed to load court details' : null;
  });

  timeSlotDisplay = computed(() => {
    const slot = this.timeSlot();
    const courtData = this.court();

    if (!slot || !courtData) {
      return null;
    }

    const dateStr = slot.date.toISOString().split('T')[0];
    const slotKey = `${slot.courtId}-${dateStr}-${slot.startTime}`;

    return {
      slotKey,
      courtId: slot.courtId,
      courtName: courtData.name,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      available: true
    } as TimeSlotDisplay;
  });

  constructor(
    private reservationService: ReservationService,
    private courtService: CourtService,
    private authService: AuthService,
    private router: Router
  ) {}

  async confirmReservation(): Promise<void> {
    this.submitting.set(true);
    this.submitError.set(null);

    const currentMember = this.authService.currentMember();

    if (!currentMember) {
      this.submitError.set('You must be logged in to create a reservation');
      this.submitting.set(false);
      return;
    }

    try {
      const selectedTimeSlot = this.timeSlot();
      const dateStr = selectedTimeSlot.date.toISOString().split('T')[0];

      const result = await this.reservationService.createReservation({
        memberId: currentMember.id,
        courtId: selectedTimeSlot.courtId,
        date: dateStr,
        startTime: selectedTimeSlot.startTime,
        endTime: selectedTimeSlot.endTime,
        partnerIds: this.partners().map((p) => p.id)
      });

      if (result.success) {
        if (!result.reservationId) {
          this.submitError.set('Reservation was created but no reservation ID was returned');
          return;
        }

        this.reservationCreated.emit(result.reservationId);
        this.router.navigate(['/home']);
      } else {
        this.submitError.set(result.error || 'Failed to create reservation');
      }
    } catch (_err) {
      this.submitError.set('An unexpected error occurred. Please try again.');
    } finally {
      this.submitting.set(false);
    }
  }

}
