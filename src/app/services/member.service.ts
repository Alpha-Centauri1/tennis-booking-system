import { Injectable } from '@angular/core';
import { Observable, from, map, catchError } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { ToastService } from './toast.service';
import { createServiceErrorHandler, unwrapSupabaseArrayResponse, unwrapSupabaseResponse } from './service-utils';
import { Member } from '../models';
import { MemberProfileView } from '../models';
import { DatabaseMember, DatabaseMemberWithClub } from '../types/database.types';

@Injectable({
  providedIn: 'root'
})
export class MemberService {
  constructor(
    private supabase: SupabaseService,
    private toastService: ToastService
  ) {}

  getMemberProfile(memberId: string): Observable<MemberProfileView> {
    return from(
      this.supabase.client
        .from('members')
        .select('*, clubs(name)')
        .eq('id', memberId)
        .single()
    ).pipe(
      map((response) => this.mapToMemberProfile(unwrapSupabaseResponse(response))),
      catchError(
        createServiceErrorHandler(
          'Error fetching member profile:',
          this.toastService,
          'Failed to load profile. Please try again.',
          'Failed to fetch member profile'
        )
      )
    );
  }

  getClubMembers(clubId: string): Observable<Member[]> {
    return from(
      this.supabase.client
        .from('members')
        .select('*')
        .eq('club_id', clubId)
        .order('name')
    ).pipe(
      map((response) => unwrapSupabaseArrayResponse(response).map((member) => this.mapToMember(member))),
      catchError(
        createServiceErrorHandler(
          'Error fetching club members:',
          this.toastService,
          'Failed to load club members. Please try again.',
          'Failed to fetch club members'
        )
      )
    );
  }

  searchMembers(clubId: string, query: string): Observable<Member[]> {
    const sanitizedQuery = query.replace(/[%_\\]/g, '\\$&');

    return from(
      this.supabase.client
        .from('members')
        .select('*')
        .eq('club_id', clubId)
        .ilike('name', `%${sanitizedQuery}%`)
        .order('name')
    ).pipe(
      map((response) => unwrapSupabaseArrayResponse(response).map((member) => this.mapToMember(member))),
      catchError(
        createServiceErrorHandler(
          'Error searching members:',
          this.toastService,
          'Failed to search members. Please try again.',
          'Failed to search members'
        )
      )
    );
  }

  private mapToMember(data: DatabaseMember): Member {
    return {
      id: data.id,
      clubId: data.club_id,
      name: data.name,
      email: data.email,
      createdAt: new Date(data.created_at)
    };
  }

  private mapToMemberProfile(data: DatabaseMemberWithClub): MemberProfileView {
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      clubName: data.clubs?.name || ''
    };
  }
}
