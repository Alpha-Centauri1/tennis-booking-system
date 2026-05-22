import { Component, computed, resource, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FormatDatePipe, FormatTimePipe } from '../../pipes';
import { ReservationService } from '../../services/reservation.service';
import { AuthService } from '../../services/auth.service';
import { ReservationDisplay } from '../../models/view.models';
import { ReservationWithDetails } from '../../models/domain.models';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormatDatePipe, FormatTimePipe],
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HomeComponent {
  private readonly upcomingReservationsResource = resource<ReservationDisplay[], { memberId: string } | undefined>({
    params: () => {
      const currentMember = this.authService.currentMember();
      return currentMember ? { memberId: currentMember.id } : undefined;
    },
    loader: async ({ params }) => {
      const reservations = await firstValueFrom(
        this.reservationService.getUpcomingReservationsWithDetails(params.memberId)
      );
      return this.mapToDisplayFormat(reservations);
    },
    defaultValue: []
  });

  readonly upcomingReservations = computed(() => this.upcomingReservationsResource.value());
  readonly loading = computed(() => this.upcomingReservationsResource.isLoading());
  readonly error = computed<string | null>(() => {
    if (!this.authService.currentMember()) {
      return 'You must be logged in to view reservations';
    }

    return this.upcomingReservationsResource.error() ? 'Failed to load reservations. Please try again.' : null;
  });

  constructor(
    private reservationService: ReservationService,
    private authService: AuthService,
    private router: Router
  ) {}

  /**
   * Map ReservationWithDetails to ReservationDisplay format
   */
  private mapToDisplayFormat(reservations: ReservationWithDetails[]): ReservationDisplay[] {
    return reservations.map(reservation => ({
      id: reservation.id,
      courtName: reservation.court.name,
      date: new Date(reservation.date),
      startTime: reservation.startTime,
      endTime: reservation.endTime,
      partners: reservation.partners.map(p => p.name)
    }));
  }

  /**
   * Navigate to reservation creation flow
   */
  startNewReservation(): void {
    this.router.navigate(['/reservation']);
  }

}
