import { Component, input, output, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TimeSlot, Court } from '../../models/domain.models';

@Component({
    selector: 'app-timeline',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './timeline.component.html',
    styleUrl: './timeline.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class TimelineComponent {
    courts = input<Court[]>([]);
    timeSlots = input<TimeSlot[]>([]);
    selectedDate = input<Date>(new Date());
    userSelectedSlot = input<TimeSlot | null>(null);
    slotSelected = output<TimeSlot>();
    dateChanged = output<Date>();

    readonly hours = Array.from({ length: 16 }, (_, i) => {
        const hour = i + 7;
        return `${hour.toString().padStart(2, '0')}:00`;
    });

    processedTimelineData = computed(() => {
        const courts = this.courts();
        const slots = this.timeSlots() || [];
        const selected = this.userSelectedSlot();

        return this.hours.map(time => ({
            time,
            courts: courts.map(court => {
                const slot = slots.find(s =>
                    s.courtId === court.id &&
                    s.startTime.startsWith(time)
                );

                let status: 'available' | 'booked' | 'unavailable' | 'selected' = 'unavailable';

                if (slot) {
                    if (selected && selected.id === slot.id) {
                        status = 'selected';
                    } else {
                        status = 'available';
                    }
                }

                return {
                    courtId: court.id,
                    courtName: court.name,
                    status,
                    slotData: slot
                };
            })
        }));
    });

    selectSlot(slot: TimeSlot): void {
        this.slotSelected.emit(slot);
    }

    changeDate(days: number): void {
        const newDate = new Date(this.selectedDate());
        newDate.setDate(newDate.getDate() + days);
        this.dateChanged.emit(newDate);
    }

    formatDate(date: Date): string {
        return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    }
}
