-- Seed data for Tennis Reservation System
-- This file provides sample data for local development and testing

INSERT INTO clubs (id, name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Courtside Tennis Club'),
  ('22222222-2222-2222-2222-222222222222', 'Ace Tennis Academy');

-- Note: Members are linked to auth.users, so we need to create auth users first

INSERT INTO courts (id, club_id, name, surface) VALUES
  ('c1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Court 1', 'Hard'),
  ('c2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Court 2', 'Hard'),
  ('c3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Court 3', 'Clay'),
  ('c4444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'Court 4', 'Grass');

INSERT INTO courts (id, club_id, name, surface) VALUES
  ('c5555555-5555-5555-5555-555555555555', '22222222-2222-2222-2222-222222222222', 'Center Court', 'Hard'),
  ('c6666666-6666-6666-6666-666666666666', '22222222-2222-2222-2222-222222222222', 'Practice Court', 'Clay');

-- Note: Sample members and reservations will be added after auth users are created
-- For local development, create test users through the Supabase auth API
-- The following users will be created with password 'password123':
-- - john.doe@example.com
-- - jane.smith@example.com
-- - bob.wilson@example.com

-- First, we need to create the auth users using Supabase's auth system
-- Since we can't directly insert into auth.users with proper password hashing in SQL,
-- we'll create a function to do this

-- Create test users with proper password hashing
DO $$
DECLARE
  user1_id UUID;
  user2_id UUID;
  user3_id UUID;
BEGIN
  -- Create user 1: john.doe@example.com
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    'a1111111-1111-1111-1111-111111111111',
    'authenticated',
    'authenticated',
    'john.doe@example.com',
    crypt('password123', gen_salt('bf')),
    NOW(),
    NOW(),
    NOW(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  ) ON CONFLICT (id) DO NOTHING;

  -- Create user 2: jane.smith@example.com
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    'a2222222-2222-2222-2222-222222222222',
    'authenticated',
    'authenticated',
    'jane.smith@example.com',
    crypt('password123', gen_salt('bf')),
    NOW(),
    NOW(),
    NOW(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  ) ON CONFLICT (id) DO NOTHING;

  -- Create user 3: bob.wilson@example.com
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    'a3333333-3333-3333-3333-333333333333',
    'authenticated',
    'authenticated',
    'bob.wilson@example.com',
    crypt('password123', gen_salt('bf')),
    NOW(),
    NOW(),
    NOW(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  ) ON CONFLICT (id) DO NOTHING;
END $$;

-- Insert corresponding members
INSERT INTO members (id, club_id, name, email) VALUES
  ('a1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'John Doe', 'john.doe@example.com'),
  ('a2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Jane Smith', 'jane.smith@example.com'),
  ('a3333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'Bob Wilson', 'bob.wilson@example.com')
ON CONFLICT (id) DO NOTHING;

-- Insert sample reservations using the new schema
-- Reservations now store court_id, date, start_time, end_time directly
INSERT INTO reservations (member_id, court_id, date, start_time, end_time, time_slot_id)
VALUES
  -- John Doe reserves Court 1 tomorrow at 10 AM
  (
    'a1111111-1111-1111-1111-111111111111',
    'c1111111-1111-1111-1111-111111111111',
    CURRENT_DATE + 1,
    '10:00:00',
    '11:00:00',
    uuid_generate_v4()  -- Generate a dummy UUID for backward compatibility
  ),
  -- Jane Smith reserves Court 2 in 2 days at 2 PM
  (
    'a2222222-2222-2222-2222-222222222222',
    'c2222222-2222-2222-2222-222222222222',
    CURRENT_DATE + 2,
    '14:00:00',
    '15:00:00',
    uuid_generate_v4()  -- Generate a dummy UUID for backward compatibility
  ),
  -- Bob Wilson reserves Center Court in 3 days at 9 AM
  (
    'a3333333-3333-3333-3333-333333333333',
    'c5555555-5555-5555-5555-555555555555',
    CURRENT_DATE + 3,
    '09:00:00',
    '10:00:00',
    uuid_generate_v4()  -- Generate a dummy UUID for backward compatibility
  )
ON CONFLICT (court_id, date, start_time) DO NOTHING;
