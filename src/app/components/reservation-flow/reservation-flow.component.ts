import { Component, computed, signal, OnInit, ChangeDetectionStrategy, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TimeSlot, Member } from '../../models/domain.models';
import { TimeSlotSelectionComponent } from '../time-slot-selection/time-slot-selection.component';
import { PartnerSelectionComponent } from '../partner-selection/partner-selection.component';
import { ConfirmationComponent } from '../confirmation/confirmation.component';
import { ReservationService } from '../../services/reservation.service';

@Component({
  selector: 'app-reservation-flow',
  standalone: true,
  imports: [
    CommonModule,
    TimeSlotSelectionComponent,
    PartnerSelectionComponent,
    ConfirmationComponent,
  ],
  templateUrl: './reservation-flow.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationFlowComponent implements OnInit {
  private currentStepSignal = signal<1 | 2 | 3>(1);

  selectedTimeSlot = computed(() => this.reservationService.draftReservation().timeSlot);
  selectedPartners = computed(() => this.reservationService.draftReservation().partners);

  currentStep = this.currentStepSignal.asReadonly();

  canProceed = computed(() => {
    const step = this.currentStepSignal();
    const timeSlot = this.selectedTimeSlot();

    if (step === 1) {
      return timeSlot !== null;
    }

    return true;
  });

  private destroyRef = inject(DestroyRef);

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private reservationService: ReservationService,
  ) {}

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const stepParam = params.get('step');
      if (stepParam) {
        const step = parseInt(stepParam, 10);
        if (step >= 1 && step <= 3) {
          if (step > 1 && !this.selectedTimeSlot()) {
            this.router.navigate(['/reservation']);
            return;
          }
          this.currentStepSignal.set(step as 1 | 2 | 3);
        }
      } else {
        this.currentStepSignal.set(1);
      }
    });
  }

  onTimeSlotSelected(timeSlot: TimeSlot): void {
    this.reservationService.updateDraftTimeSlot(timeSlot);
  }

  onPartnersSelected(partners: Member[]): void {
    this.reservationService.updateDraftPartners(partners);
  }

  onReservationCreated(_reservationId: string): void {
    this.reservationService.clearDraft();
    this.router.navigate(['/home']);
  }

  nextStep(): void {
    const current = this.currentStepSignal();
    if (current < 3 && this.canProceed()) {
      const nextStep = (current + 1) as 1 | 2 | 3;
      this.router.navigate(['/reservation', nextStep]);
    }
  }

  previousStep(): void {
    const current = this.currentStepSignal();
    if (current > 1) {
      const prevStep = (current - 1) as 1 | 2 | 3;
      this.router.navigate(['/reservation', prevStep]);
    }
  }

  cancel(): void {
    this.reservationService.clearDraft();

    this.router.navigate(['/home']);
  }
}

