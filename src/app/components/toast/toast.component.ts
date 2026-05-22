import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ToastComponent {
  private toastService = inject(ToastService);
  toasts = this.toastService.getToasts();

  removeToast(id: string): void {
    this.toastService.remove(id);
  }

  getToastClasses(type: string): string {
    const baseClasses = 'px-4 py-3 rounded-xl shadow-sm flex items-center justify-between min-w-[300px] max-w-md animate-fade-in';

    switch (type) {
      case 'success':
        return `${baseClasses} bg-blue-50 text-blue-800 border border-blue-100`;
      case 'error':
        return `${baseClasses} bg-red-50 text-red-800 border border-red-100`;
      case 'warning':
        return `${baseClasses} bg-amber-50 text-amber-800 border border-amber-100`;
      case 'info':
        return `${baseClasses} bg-blue-50 text-blue-800 border border-blue-100`;
      default:
        return `${baseClasses} bg-neutral-50 text-neutral-800 border border-neutral-200`;
    }
  }

  getIconForType(type: string): string {
    switch (type) {
      case 'success':
        return '✓';
      case 'error':
        return '✕';
      case 'warning':
        return '⚠';
      case 'info':
        return 'ℹ';
      default:
        return '';
    }
  }
}
