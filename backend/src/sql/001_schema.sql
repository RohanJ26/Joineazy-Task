DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;

CREATE TYPE user_role AS ENUM ('student', 'admin');
CREATE TYPE invite_status AS ENUM ('pending', 'accepted', 'declined');
CREATE TYPE assignment_audience AS ENUM ('group', 'all_students');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role user_role NOT NULL,
  student_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT student_id_matches_role CHECK (
    (role = 'student' AND student_id IS NOT NULL)
    OR (role = 'admin' AND student_id IS NULL)
  )
);

CREATE TABLE groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  creator_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE group_members (
  group_id UUID NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE group_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  inviter_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  invitee_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  status invite_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX group_invites_one_pending
  ON group_invites (group_id, invitee_id)
  WHERE status = 'pending';

CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  due_at TIMESTAMPTZ NOT NULL,
  onedrive_url TEXT NOT NULL,
  audience assignment_audience NOT NULL,
  group_id UUID REFERENCES groups (id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT assignment_audience_target CHECK (
    (audience = 'group' AND group_id IS NOT NULL)
    OR (audience = 'all_students' AND group_id IS NULL)
  )
);

CREATE TABLE submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
  group_id UUID REFERENCES groups (id) ON DELETE CASCADE,
  user_id UUID REFERENCES users (id) ON DELETE CASCADE,
  confirmed_by UUID NOT NULL REFERENCES users (id),
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT submission_one_subject CHECK (
    (group_id IS NOT NULL AND user_id IS NULL)
    OR (group_id IS NULL AND user_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX submissions_one_per_group
  ON submissions (assignment_id, group_id)
  WHERE group_id IS NOT NULL;

CREATE UNIQUE INDEX submissions_one_per_student
  ON submissions (assignment_id, user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX group_members_user_idx ON group_members (user_id);
CREATE INDEX assignments_group_idx ON assignments (group_id);
CREATE INDEX assignments_audience_idx ON assignments (audience);
CREATE INDEX submissions_assignment_idx ON submissions (assignment_id);
