import { Injectable, signal, computed, Signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ToastService } from './toast.service';
import { Member } from '../models';
import { AuthResult } from '../models/service.models';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentMemberSignal = signal<Member | null>(null);
  readonly currentMember = this.currentMemberSignal.asReadonly();

  isAuthenticatedSignal = computed(() => this.currentMember() !== null);

  constructor(
    private supabaseService: SupabaseService,
    private toastService: ToastService
  ) {
    this.initializeAuthState();
  }

  /**
   * Initialize authentication state by checking current session
   */
  private async initializeAuthState(): Promise<void> {
    const { data: { session } } = await this.supabaseService.client.auth.getSession();

    if (session?.user) {
      await this.loadMemberData(session.user.id);
    }

    this.supabaseService.client.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        await this.loadMemberData(session.user.id);
      } else {
        this.setCurrentMember(null);
      }
    });
  }

  /**
   * Load member data from database
   */
  private async loadMemberData(userId: string): Promise<void> {
    try {
      const { data, error } = await this.supabaseService.client
        .from('members')
        .select('*')
        .eq('id', userId)
        .single();

      if (data && !error) {
        const member: Member = {
          id: data.id,
          clubId: data.club_id,
          name: data.name,
          email: data.email,
          createdAt: new Date(data.created_at)
        };
        this.setCurrentMember(member);
      } else {
        this.setCurrentMember(null);
        if (error) {
          console.error('Error loading member data:', error);
          this.toastService.error('Failed to load user profile');
        }
      }
    } catch (error) {
      console.error('Unexpected error loading member data:', error);
      this.setCurrentMember(null);
      this.toastService.error('An unexpected error occurred');
    }
  }

  /**
   * Update current member in signal
   */
  private setCurrentMember(member: Member | null): void {
    this.currentMemberSignal.set(member);
  }

  /**
   * Get current member signal (for use in components)
   */
  getCurrentMemberSignal(): Signal<Member | null> {
    return this.currentMember;
  }

  /**
   * Sign in with email and password
   */
  async signIn(email: string, password: string): Promise<AuthResult> {
    try {
      if (!email || !password) {
        return {
          success: false,
          error: 'Email and password are required'
        };
      }

      const { data, error } = await this.supabaseService.client.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        const errorMessage = error.message === 'Invalid login credentials'
          ? 'Invalid email or password. Please try again.'
          : error.message;

        this.toastService.error(errorMessage);
        return {
          success: false,
          error: errorMessage
        };
      }

      if (data.user) {
        await this.loadMemberData(data.user.id);
        this.toastService.success('Successfully logged in');
      }

      return {
        success: true
      };
    } catch (error) {
      const errorMessage = 'An unexpected error occurred during sign in';
      console.error('Sign in error:', error);
      this.toastService.error(errorMessage);
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Sign out current user
   */
  async signOut(): Promise<void> {
    try {
      await this.supabaseService.client.auth.signOut();
      this.setCurrentMember(null);
      this.toastService.success('Successfully logged out');
    } catch (error) {
      console.error('Sign out error:', error);
      this.toastService.error('Failed to log out. Please try again.');
    }
  }

}
