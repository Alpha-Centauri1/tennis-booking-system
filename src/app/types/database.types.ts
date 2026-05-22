export interface DatabaseMember {
  id: string;
  club_id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface DatabaseCourt {
  id: string;
  club_id: string;
  name: string;
  surface: string;
  open_time?: string;
  close_time?: string;
  created_at: string;
}

export interface DatabaseReservation {
  id: string;
  member_id: string;
  court_id: string;
  date: string;
  start_time: string;
  end_time: string;
  created_at: string;
}

export interface DatabaseReservationWithDetails extends DatabaseReservation {
  courts: DatabaseCourt;
  members: DatabaseMember;
  reservation_partners: Array<{
    members: DatabaseMember;
  }>;
}

export interface DatabaseMemberWithClub extends DatabaseMember {
  clubs: { name: string };
}

export interface DatabaseReservationPartnerWithMember {
  members: DatabaseMember;
}

export interface DatabaseReservationTimeInfo {
  court_id: string;
  date: string;
  start_time: string;
  end_time: string;
}
