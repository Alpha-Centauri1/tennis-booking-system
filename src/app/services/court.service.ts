import { Injectable } from '@angular/core';
import { Observable, from, map, catchError, shareReplay, timer } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { ToastService } from './toast.service';
import { createServiceErrorHandler, unwrapSupabaseArrayResponse, unwrapSupabaseResponse } from './service-utils';
import { Court } from '../models/domain.models';
import { DatabaseCourt } from '../types/database.types';

@Injectable({
  providedIn: 'root'
})
export class CourtService {
  private courtsCache = new Map<string, Observable<Court[]>>();
  private readonly CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

  constructor(
    private supabase: SupabaseService,
    private toastService: ToastService
  ) {}

  getCourts(clubId: string): Observable<Court[]> {
    if (!this.courtsCache.has(clubId)) {
      const courts$ = this.fetchCourts(clubId).pipe(
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.courtsCache.set(clubId, courts$);

      timer(this.CACHE_DURATION_MS).subscribe(() => {
        this.courtsCache.delete(clubId);
      });
    }
    return this.courtsCache.get(clubId)!;
  }

  private fetchCourts(clubId: string): Observable<Court[]> {
    return from(
      this.supabase.client
        .from('courts')
        .select('*')
        .eq('club_id', clubId)
        .order('name')
    ).pipe(
      map((response) => unwrapSupabaseArrayResponse(response).map((court) => this.mapToCourt(court))),
      catchError(
        createServiceErrorHandler(
          'Error fetching courts:',
          this.toastService,
          'Failed to load courts. Please try again.',
          'Failed to fetch courts'
        )
      )
    );
  }

  getCourt(courtId: string): Observable<Court> {
    return from(
      this.supabase.client
        .from('courts')
        .select('*')
        .eq('id', courtId)
        .single()
    ).pipe(
      map((response) => this.mapToCourt(unwrapSupabaseResponse(response))),
      catchError(
        createServiceErrorHandler(
          'Error fetching court:',
          this.toastService,
          'Failed to load court details. Please try again.',
          'Failed to fetch court'
        )
      )
    );
  }

  /**
   * Clear the courts cache - useful when court data might have changed
   */
  clearCache(): void {
    this.courtsCache.clear();
  }

  private mapToCourt(data: DatabaseCourt): Court {
    return {
      id: data.id,
      clubId: data.club_id,
      name: data.name,
      surface: data.surface,
      openTime: data.open_time,
      closeTime: data.close_time,
      createdAt: new Date(data.created_at)
    };
  }
}
