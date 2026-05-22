import { Component, output, signal, computed, resource, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { MemberService } from '../../services/member.service';
import { AuthService } from '../../services/auth.service';
import { Member } from '../../models/domain.models';

@Component({
  selector: 'app-partner-selection',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './partner-selection.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PartnerSelectionComponent {
  partnersSelected = output<Member[]>();

  private readonly membersResource = resource<Member[], { clubId: string } | undefined>({
    params: () => {
      const currentMember = this.authService.currentMember();
      return currentMember ? { clubId: currentMember.clubId } : undefined;
    },
    loader: async ({ params }) => firstValueFrom(this.memberService.getClubMembers(params.clubId)),
    defaultValue: []
  });

  readonly loading = computed(() => this.membersResource.isLoading());
  readonly error = computed<string | null>(() => {
    if (!this.authService.currentMember()) {
      return 'You must be logged in to view club members';
    }

    return this.membersResource.error() ? 'Failed to load club members. Please try again.' : null;
  });
  readonly allMembers = computed(() => this.membersResource.value());
  selectedPartners = signal<Member[]>([]);
  searchQuery = signal<string>('');

  filteredMembers = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const members = this.allMembers();
    const currentMember = this.authService.currentMember();
    
    let filtered = members.filter(m => m.id !== currentMember?.id);
    
    if (query) {
      filtered = filtered.filter(m => 
        m.name.toLowerCase().includes(query) || 
        m.email.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  });

  constructor(
    private memberService: MemberService,
    private authService: AuthService
  ) {}

  updateSearchQuery(query: string): void {
    this.searchQuery.set(query);
  }

  togglePartner(member: Member): void {
    const current = this.selectedPartners();
    const index = current.findIndex(p => p.id === member.id);
    
    if (index >= 0) {
      const updated = [...current.slice(0, index), ...current.slice(index + 1)];
      this.selectedPartners.set(updated);
    } else {
      this.selectedPartners.set([...current, member]);
    }
    
    this.partnersSelected.emit(this.selectedPartners());
  }

  isSelected(memberId: string): boolean {
    return this.selectedPartners().some(p => p.id === memberId);
  }

  clearSelection(): void {
    this.selectedPartners.set([]);
    this.partnersSelected.emit([]);
  }
}
