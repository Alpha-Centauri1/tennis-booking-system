import { Component, computed, resource, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { MemberService } from '../../services/member.service';
import { AuthService } from '../../services/auth.service';
import { MemberProfileView } from '../../models/view.models';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './profile.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfileComponent {
  private readonly profileResource = resource<MemberProfileView | null, { memberId: string } | undefined>({
    params: () => {
      const currentMember = this.authService.currentMember();
      return currentMember ? { memberId: currentMember.id } : undefined;
    },
    loader: async ({ params }) => firstValueFrom(this.memberService.getMemberProfile(params.memberId)),
    defaultValue: null
  });

  readonly member = computed(() => this.profileResource.value());
  readonly loading = computed(() => this.profileResource.isLoading());
  readonly error = computed<string | null>(() => {
    if (!this.authService.currentMember()) {
      return 'You must be logged in to view your profile';
    }

    return this.profileResource.error() ? 'Failed to load profile. Please try again.' : null;
  });

  constructor(
    private memberService: MemberService,
    private authService: AuthService
  ) {}
}
