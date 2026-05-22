export interface AuthResult {
  success: boolean;
  error?: string;
}

export interface CreateReservationRequest {
  memberId: string;
  courtId: string;
  date: string;
  startTime: string;
  endTime: string;
  partnerIds: string[];
}

export interface ReservationResult {
  success: boolean;
  reservationId?: string;
  error?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface CancelReservationResult {
  success: boolean;
  error?: string;
}
