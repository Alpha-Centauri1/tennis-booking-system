export interface Member {
  id: string;
  clubId: string;
  name: string;
  email: string;
  createdAt: Date;
}

export interface Court {
  id: string;
  clubId: string;
  name: string;
  surface: string;
  openTime?: string;
  closeTime?: string;
  createdAt: Date;
}

export interface TimeSlot {
  id: string;
  courtId: string;
  date: Date;
  startTime: string;
  endTime: string;
  createdAt?: Date;
}

export interface Reservation {
  id: string;
  memberId: string;
  courtId: string;
  date: string;
  startTime: string;
  endTime: string;
  createdAt: Date;
}

export interface ReservationWithDetails {
  id: string;
  member: Member;
  court: Court;
  date: string;
  startTime: string;
  endTime: string;
  partners: Member[];
  createdAt: Date;
}
