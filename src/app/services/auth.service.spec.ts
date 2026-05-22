import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';
import { ToastService } from './toast.service';

describe('AuthService', () => {
  let service: AuthService;
  let mockSignInWithPassword: ReturnType<typeof vi.fn>;
  let mockSignOut: ReturnType<typeof vi.fn>;
  let mockGetSession: ReturnType<typeof vi.fn>;
  let mockOnAuthStateChange: ReturnType<typeof vi.fn>;
  let mockFrom: ReturnType<typeof vi.fn>;
  let mockSelect: ReturnType<typeof vi.fn>;
  let toastService: ToastService;

  const mockUser = {
    id: 'user-123',
    email: 'test@example.com',
  };

  const mockSession = {
    user: mockUser,
    access_token: 'token',
  };

  const mockMember = {
    id: 'user-123',
    club_id: 'club-1',
    name: 'Test User',
    email: 'test@example.com',
    created_at: '2025-01-01T00:00:00Z',
  };

  beforeEach(() => {
    mockSignInWithPassword = vi.fn();
    mockSignOut = vi.fn();
    mockGetSession = vi.fn().mockResolvedValue({ data: { session: undefined } });
    mockOnAuthStateChange = vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
    mockSelect = vi.fn();
    mockFrom = vi.fn().mockReturnValue({ select: mockSelect, eq: mockSelect });

    const supabaseMock = {
      client: {
        auth: {
          signInWithPassword: mockSignInWithPassword,
          signOut: mockSignOut,
          getSession: mockGetSession,
          onAuthStateChange: mockOnAuthStateChange,
        },
        from: mockFrom,
      },
    } as unknown as SupabaseService;

    toastService = new ToastService();
    service = new AuthService(supabaseMock, toastService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('signIn', () => {
    it('should return error if email is empty', async () => {
      const result = await service.signIn('', 'password');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Email and password are required');
    });

    it('should return error if password is empty', async () => {
      const result = await service.signIn('test@example.com', '');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Email and password are required');
    });

    it('should return error on invalid credentials', async () => {
      mockSignInWithPassword.mockResolvedValue({
        error: { message: 'Invalid login credentials' },
      });

      const result = await service.signIn('test@example.com', 'wrongpassword');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid email or password. Please try again.');
    });

    it('should succeed with valid credentials', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      });
      mockGetSession.mockResolvedValue({ data: { session: mockSession } });
      mockSelect.mockResolvedValue({ data: mockMember, error: null });

      const result = await service.signIn('test@example.com', 'password');
      expect(result.success).toBe(true);
    });
  });

  describe('signOut', () => {
    it('should call signOut and clear member', async () => {
      mockSignOut.mockResolvedValue({ error: null });
      await service.signOut();
      expect(mockSignOut).toHaveBeenCalled();

      expect(service.isAuthenticatedSignal()).toBe(false);
    });
  });

  describe('isAuthenticatedSignal', () => {
    it('should return false initially when no session', () => {
      mockGetSession.mockResolvedValue({ data: { session: null } });
      expect(service.isAuthenticatedSignal()).toBe(false);
    });
  });

  describe('getCurrentMemberSignal', () => {
    it('should return null initially when no session', () => {
      const member = service.getCurrentMemberSignal()();
      expect(member).toBeNull();
    });
  });
});
