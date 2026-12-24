-- Round 2 schema enhancement.
-- Adds courses, course enrollments, submission types (individual vs group) and
-- moves assignment visibility from "one group / all students" to course membership.
-- Safe to run once against a Round 1 database: existing rows are migrated.

DO $$ BEGIN
  CREATE TYPE submission_type AS ENUM ('individual', 'group');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  term TEXT NOT NULL DEFAULT '',
  professor_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS course_enrollments (
  course_id UUID NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, student_id)
);

-- A group now belongs to a course, and its creator_id is its leader.
ALTER TABLE groups ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES courses (id) ON DELETE CASCADE;
ALTER TABLE groups ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- An assignment now belongs to a course and is either individual or group work.
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES courses (id) ON DELETE CASCADE;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS submission_type submission_type;

UPDATE assignments
SET submission_type = CASE
  WHEN audience = 'group' THEN 'group'::submission_type
  ELSE 'individual'::submission_type
END
WHERE submission_type IS NULL;

ALTER TABLE assignments ALTER COLUMN submission_type SET DEFAULT 'individual';
ALTER TABLE assignments ALTER COLUMN submission_type SET NOT NULL;

-- Migrate Round 1 data: create a course per professor for assignments that were
-- posted before courses existed, then attach legacy groups to a course.
DO $$
DECLARE
  prof RECORD;
  v_course_id UUID;
BEGIN
  FOR prof IN
    SELECT DISTINCT created_by AS professor_id
    FROM assignments
    WHERE course_id IS NULL
  LOOP
    INSERT INTO courses (code, title, term, professor_id)
    VALUES ('LEGACY-' || upper(substr(prof.professor_id::text, 1, 6)), 'Migrated course', 'Before Round 2', prof.professor_id)
    RETURNING id INTO v_course_id;

    UPDATE assignments
    SET course_id = v_course_id
    WHERE course_id IS NULL AND created_by = prof.professor_id;
  END LOOP;

  UPDATE groups
  SET course_id = (SELECT id FROM courses ORDER BY created_at LIMIT 1)
  WHERE course_id IS NULL;
END $$;

ALTER TABLE assignments ALTER COLUMN course_id SET NOT NULL;

ALTER TABLE assignments DROP CONSTRAINT IF EXISTS assignment_audience_target;
ALTER TABLE assignments DROP COLUMN IF EXISTS audience;
ALTER TABLE assignments DROP COLUMN IF EXISTS group_id;
DROP TYPE IF EXISTS assignment_audience;

CREATE INDEX IF NOT EXISTS courses_professor_idx ON courses (professor_id);
CREATE INDEX IF NOT EXISTS course_enrollments_student_idx ON course_enrollments (student_id);
CREATE INDEX IF NOT EXISTS groups_course_idx ON groups (course_id);
CREATE UNIQUE INDEX IF NOT EXISTS groups_course_name_unique ON groups (course_id, lower(name));
CREATE INDEX IF NOT EXISTS assignments_course_idx ON assignments (course_id);
CREATE INDEX IF NOT EXISTS assignments_due_idx ON assignments (due_at);
