import { Injectable } from '@angular/core';
import { Observable, from, map, catchError, of, shareReplay } from 'rxjs';
import { SupabaseService } from './supabase.service';

interface SystemConfig {
  defaultSlotDuration: number;
  defaultOpenTime: string;
  defaultCloseTime: string;
  minimumBookingWindow: number;
}

@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  private configCache$: Observable<SystemConfig> | null = null;

  constructor(private supabase: SupabaseService) {}

  /**
   * Get system configuration with caching
   * Fetches configuration from database on first call, then returns cached value
   */
  getConfig(): Observable<SystemConfig> {
    if (!this.configCache$) {
      this.configCache$ = this.fetchConfig().pipe(
        shareReplay(1) // Cache the result and share among subscribers
      );
    }
    return this.configCache$;
  }

  /**
   * Clear the cache to force a fresh fetch on next request
   * Useful when configuration is updated
   */
  clearCache(): void {
    this.configCache$ = null;
  }

  /**
   * Fetch configuration from database
   */
  private fetchConfig(): Observable<SystemConfig> {
    return from(
      this.supabase.client
        .from('system_config')
        .select('key, value')
    ).pipe(
      map(response => {
        if (response.error) {
          throw new Error(response.error.message);
        }

        const configMap = new Map<string, string>();
        response.data.forEach(item => {
          configMap.set(item.key, item.value);
        });

        return {
          defaultSlotDuration: this.parseNumber(
            configMap.get('default_slot_duration'),
            60
          ),
          defaultOpenTime: configMap.get('default_open_time') || '08:00',
          defaultCloseTime: configMap.get('default_close_time') || '22:00',
          minimumBookingWindow: this.parseNumber(
            configMap.get('minimum_booking_window'),
            60
          )
        };
      }),
      catchError(error => {
        console.error('Error fetching system configuration:', error);
        return of({
          defaultSlotDuration: 60,
          defaultOpenTime: '08:00',
          defaultCloseTime: '22:00',
          minimumBookingWindow: 60
        });
      })
    );
  }

  /**
   * Parse string to number with fallback default
   */
  private parseNumber(value: string | undefined, defaultValue: number): number {
    if (!value) {
      return defaultValue;
    }
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? defaultValue : parsed;
  }
}
