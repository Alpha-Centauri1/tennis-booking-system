CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE clubs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE members (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE courts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  surface TEXT,
  open_time TIME DEFAULT '08:00',
  close_time TIME DEFAULT '22:00',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE reservations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  court_id UUID NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  time_slot_id UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(court_id, date, start_time),
  CHECK (start_time < end_time)
);

CREATE TABLE reservation_partners (
  reservation_id UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY (reservation_id, member_id)
);

CREATE TABLE system_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.user_club_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT club_id FROM members WHERE id = auth.uid() LIMIT 1;
$$;

CREATE INDEX idx_reservations_member ON reservations(member_id);
CREATE INDEX idx_reservations_court_date_time ON reservations(court_id, date, start_time);
CREATE INDEX idx_reservations_date ON reservations(date);
CREATE INDEX idx_members_club ON members(club_id);
CREATE INDEX idx_courts_club ON courts(club_id);
CREATE INDEX idx_reservation_partners_reservation ON reservation_partners(reservation_id);
CREATE INDEX idx_reservation_partners_member ON reservation_partners(member_id);

ALTER TABLE clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE courts ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservation_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clubs are viewable by authenticated users"
  ON clubs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Members can view their own profile"
  ON members FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Members can view other members in their club"
  ON members FOR SELECT
  TO authenticated
  USING (club_id = public.user_club_id());

CREATE POLICY "Courts are viewable by club members"
  ON courts FOR SELECT
  TO authenticated
  USING (
    club_id IN (
      SELECT club_id FROM members WHERE id = auth.uid()
    )
  );

CREATE POLICY "Members can view their own reservations"
  ON reservations FOR SELECT
  TO authenticated
  USING (member_id = auth.uid());

CREATE POLICY "Members can view reservations in their club"
  ON reservations FOR SELECT
  TO authenticated
  USING (
    court_id IN (
      SELECT c.id FROM courts c
      INNER JOIN members m ON m.club_id = c.club_id
      WHERE m.id = auth.uid()
    )
  );

CREATE POLICY "Members can create reservations"
  ON reservations FOR INSERT
  TO authenticated
  WITH CHECK (
    member_id = auth.uid() AND
    court_id IN (
      SELECT c.id FROM courts c
      INNER JOIN members m ON m.club_id = c.club_id
      WHERE m.id = auth.uid()
    )
  );

CREATE POLICY "Members can delete their own reservations"
  ON reservations FOR DELETE
  TO authenticated
  USING (member_id = auth.uid());

CREATE POLICY "Members can view partners for their reservations"
  ON reservation_partners FOR SELECT
  TO authenticated
  USING (
    reservation_id IN (
      SELECT id FROM reservations WHERE member_id = auth.uid()
    )
  );

CREATE POLICY "Members can view partners for club reservations"
  ON reservation_partners FOR SELECT
  TO authenticated
  USING (
    reservation_id IN (
      SELECT r.id FROM reservations r
      INNER JOIN members m ON m.id = r.member_id
      WHERE m.club_id IN (
        SELECT club_id FROM members WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Members can add partners to their reservations"
  ON reservation_partners FOR INSERT
  TO authenticated
  WITH CHECK (
    reservation_id IN (
      SELECT id FROM reservations WHERE member_id = auth.uid()
    )
  );

CREATE POLICY "Members can remove partners from their reservations"
  ON reservation_partners FOR DELETE
  TO authenticated
  USING (
    reservation_id IN (
      SELECT id FROM reservations WHERE member_id = auth.uid()
    )
  );

CREATE POLICY "System config is viewable by authenticated users"
  ON system_config FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "System config is updatable by service role"
  ON system_config FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

INSERT INTO system_config (key, value) VALUES
  ('default_slot_duration', '60'),
  ('default_open_time', '08:00'),
  ('default_close_time', '22:00'),
  ('minimum_booking_window', '60');

COMMENT ON COLUMN reservations.time_slot_id IS 'DEPRECATED: This column is no longer used. Use court_id, date, start_time, end_time instead.';
