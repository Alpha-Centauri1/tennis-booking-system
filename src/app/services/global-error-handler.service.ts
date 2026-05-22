import { ErrorHandler, Injectable, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Injectable({
  providedIn: 'root'
})
export class GlobalErrorHandler implements ErrorHandler {
  private toastService = inject(ToastService);

  handleError(error: unknown): void {
    console.error('Global error:', error);

    this.toastService.error(
      'An unexpected error occurred. Please refresh the page and try again.'
    );

    throw error;
  }
}
