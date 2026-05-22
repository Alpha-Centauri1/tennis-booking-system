export interface ReservationDisplay {
  id: string;
  courtName: string;
  date: Date;
  startTime: string;
  endTime: string;
  partners: string[];
}

export interface TimeSlotDisplay {
  slotKey: string;
  courtId: string;
  courtName: string;
  date: Date;
  startTime: string;
  endTime: string;
  available: boolean;
}

export interface MemberProfileView {
  id: string;
  name: string;
  email: string;
  clubName: string;
}
