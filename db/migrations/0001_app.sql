CREATE SCHEMA IF NOT EXISTS app;

CREATE TABLE IF NOT EXISTS app.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_cents integer NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'USD',
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES app.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  bunny_video_id text,
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, sort_order)
);

CREATE TABLE IF NOT EXISTS app.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES app.lessons(id) ON DELETE CASCADE,
  prompt text NOT NULL,
  options jsonb NOT NULL,
  correct_option_id text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  tax_id text,
  contact_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.company_members (
  company_id uuid NOT NULL REFERENCES app.companies(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, user_id)
);

CREATE TABLE IF NOT EXISTS app.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES app.courses(id) ON DELETE CASCADE,
  company_id uuid REFERENCES app.companies(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'completed')),
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS app.lesson_progress (
  user_id text NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES app.lessons(id) ON DELETE CASCADE,
  completed boolean NOT NULL DEFAULT false,
  score integer CHECK (score >= 0 AND score <= 100),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS app.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES app.courses(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'qpaypro',
  provider_reference text NOT NULL UNIQUE,
  amount_cents integer NOT NULL CHECK (amount_cents >= 0),
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES app.courses(id) ON DELETE CASCADE,
  serial text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);

CREATE INDEX IF NOT EXISTS lessons_course_id_idx ON app.lessons (course_id);
CREATE INDEX IF NOT EXISTS questions_lesson_id_idx ON app.questions (lesson_id);
CREATE INDEX IF NOT EXISTS enrollments_course_id_idx ON app.enrollments (course_id);
CREATE INDEX IF NOT EXISTS company_members_user_id_idx ON app.company_members (user_id);
CREATE INDEX IF NOT EXISTS lesson_progress_lesson_id_idx ON app.lesson_progress (lesson_id);
CREATE INDEX IF NOT EXISTS payments_user_id_idx ON app.payments (user_id);
CREATE INDEX IF NOT EXISTS certificates_course_id_idx ON app.certificates (course_id);
