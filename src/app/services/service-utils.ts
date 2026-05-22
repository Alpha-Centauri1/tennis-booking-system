import { throwError } from 'rxjs';
import { ToastService } from './toast.service';

type SupabaseError = { message: string } | null;

interface SupabaseResponse<TData> {
  data: TData;
  error: SupabaseError;
}

export function unwrapSupabaseResponse<TData>(
  response: SupabaseResponse<TData | null>,
  emptyDataMessage = 'No data returned from database'
): TData {
  if (response.error) {
    throw new Error(response.error.message);
  }

  if (response.data === null) {
    throw new Error(emptyDataMessage);
  }

  return response.data;
}

export function unwrapSupabaseArrayResponse<TData>(response: SupabaseResponse<TData[] | null>): TData[] {
  if (response.error) {
    throw new Error(response.error.message);
  }

  return response.data ?? [];
}

export function createServiceErrorHandler(
  logPrefix: string,
  toastService: ToastService,
  userMessage: string,
  technicalMessage: string
) {
  return (error: unknown) => {
    console.error(logPrefix, error);
    toastService.error(userMessage);
    return throwError(() => new Error(technicalMessage));
  };
}
