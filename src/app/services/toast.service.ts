import { Injectable, signal, Signal } from '@angular/core';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration: number;
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private toasts = signal<Toast[]>([]);
  private nextId = 0;
  private readonly MAX_TOASTS = 5;

  getToasts(): Signal<Toast[]> {
    return this.toasts.asReadonly();
  }

  success(message: string, duration: number = 3000): void {
    this.show(message, 'success', duration);
  }

  error(message: string, duration: number = 5000): void {
    this.show(message, 'error', duration);
  }

  info(message: string, duration: number = 3000): void {
    this.show(message, 'info', duration);
  }

  warning(message: string, duration: number = 4000): void {
    this.show(message, 'warning', duration);
  }

  /**
   * Show a toast with custom type and duration
   * Limits the number of simultaneous toasts to prevent UI flooding
   */
  private show(message: string, type: ToastType, duration: number): void {
    const id = `toast-${this.nextId++}`;
    const toast: Toast = { id, message, type, duration };

    this.toasts.update(toasts => {
      const newToasts = [...toasts, toast];
      if (newToasts.length > this.MAX_TOASTS) {
        newToasts.shift();
      }
      return newToasts;
    });

    setTimeout(() => {
      this.remove(id);
    }, duration);
  }

  remove(id: string): void {
    this.toasts.update(toasts => toasts.filter(t => t.id !== id));
  }

  clear(): void {
    this.toasts.set([]);
  }
}
