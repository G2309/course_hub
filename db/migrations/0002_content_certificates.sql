ALTER TABLE app.courses
  ADD COLUMN IF NOT EXISTS certificate_price_cents integer NOT NULL DEFAULT 0 CHECK (certificate_price_cents >= 0);

ALTER TABLE app.payments
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'course' CHECK (purpose IN ('course', 'certificate'));

ALTER TABLE app.certificates
  ADD COLUMN IF NOT EXISTS recipient_name text;

CREATE TABLE IF NOT EXISTS app.lesson_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES app.lessons(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('text', 'image', 'interactive')),
  position integer NOT NULL DEFAULT 0,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, position)
);

CREATE INDEX IF NOT EXISTS lesson_blocks_lesson_id_idx ON app.lesson_blocks (lesson_id);
CREATE INDEX IF NOT EXISTS payments_purpose_idx ON app.payments (purpose, user_id, course_id);
