-- Round 3: a group assignment can be given to every group in the course or
-- only to hand-picked groups. assignment_groups stores the picked groups, and
-- group_targeting keeps "all groups" explicit so an emptied pick list can never
-- silently widen an assignment to the whole course.

ALTER TABLE assignments ADD COLUMN IF NOT EXISTS group_targeting TEXT NOT NULL DEFAULT 'all';

DO $$ BEGIN
  ALTER TABLE assignments
    ADD CONSTRAINT assignments_group_targeting_check CHECK (group_targeting IN ('all', 'selected'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS assignment_groups (
  assignment_id UUID NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (assignment_id, group_id)
);

CREATE INDEX IF NOT EXISTS assignment_groups_group_idx ON assignment_groups (group_id);
