import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
import cors from "@fastify/cors";
import formbody from "@fastify/formbody";
import { fromNodeHeaders } from "better-auth/node";
import Fastify, { type FastifyError, type FastifyInstance, type FastifyRequest } from "fastify";
import { auth } from "./auth.js";
import { readBranding } from "./brand.js";
import { renderCertificate } from "./certificate.js";
import { config } from "./config.js";
import { parseBlockPayload, toLessonBlock, type BlockKind, type BlockPayload, type LessonBlockRow } from "./content.js";
import { query, withTransaction } from "./db.js";
import { sendEmail } from "./email.js";
import { certificateAccess, certificateCurrency, expectedPaymentAmount, paymentPurposes, type CoursePriceRow, type PaymentPurpose } from "./pricing.js";
import { normalizeDisplayName } from "./profile.js";
import { registerSchemas } from "./schemas.js";
import { signVideo } from "./video.js";

interface CourseRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  price_cents: number;
  currency: string;
  published: boolean;
  created_at: Date;
  certificate_price_cents?: number;
}

interface LessonRow {
  id: string;
  course_id: string;
  title: string;
  sort_order: number;
  bunny_video_id: string | null;
  duration_seconds: number;
  created_at: Date;
}

interface QuestionRow {
  id: string;
  lesson_id: string;
  prompt: string;
  options: unknown;
  correct_option_id: string;
  sort_order: number;
}

interface EnrollmentRow {
  id: string;
  user_id: string;
  course_id: string;
  status: string;
  enrolled_at: Date;
}

interface ProgressRow {
  lesson_id: string;
  completed: boolean;
  score: number | null;
  updated_at: Date;
}

interface VideoRow {
  bunny_video_id: string | null;
}

interface CertificateRow {
  course_title: string;
  user_name: string;
  total_lessons: string;
  done_lessons: string;
}

interface QuestionOption {
  id: string;
  label: string;
}

interface AdminCourseBody {
  slug: string;
  title: string;
  description?: string;
  priceCents?: number;
  currency?: string;
  published?: boolean;
  certificatePriceCents?: number;
}

interface AdminLessonBody {
  courseId: string;
  title: string;
  position?: number;
  bunnyVideoId?: string;
  durationSeconds?: number;
}

interface AdminQuestionBody {
  lessonId: string;
  prompt: string;
  options: QuestionOption[];
  correctOptionId: string;
  position?: number;
}

interface AdminEnrollmentBody {
  userId: string;
  courseId: string;
}

interface CompanyEnrollBody {
  email: string;
  name: string;
  password: string;
  courseId: string;
}

interface QuizSubmitBody {
  answers: { questionId: string; optionId: string }[];
}

interface WebhookEvent {
  reference: string;
  userId: string;
  courseId: string;
  amountCents: number;
  currency: string;
  purpose: PaymentPurpose;
}

interface AdminLessonBlockBody {
  lessonId: string;
  kind: BlockKind;
  payload: unknown;
  position?: number;
}

interface CertificateStateRow {
  course_title: string;
  user_name: string;
  certificate_price_cents: number;
  total_lessons: number;
  done_lessons: number;
  paid: number;
}

const uuidPattern = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const rawBodies = new WeakMap<FastifyRequest, Buffer>();
const errorResponses = {
  400: { $ref: "error#" },
  401: { $ref: "error#" },
  403: { $ref: "error#" },
  404: { $ref: "error#" },
  413: { $ref: "error#" },
  402: { $ref: "error#" },
  429: { $ref: "error#" },
  500: { $ref: "error#" },
};

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();
let lastPrune = Date.now();

function httpError(statusCode: number, message: string): Error & { statusCode: number } {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
}

function assertUuid(value: string): void {
  if (!uuidPattern.test(value)) {
    throw httpError(400, "Invalid identifier");
  }
}

function allowRequest(key: string): boolean {
  const now = Date.now();
  if (now - lastPrune > config.rateLimitWindowMs) {
    for (const [bucketKey, bucket] of rateBuckets) {
      if (bucket.resetAt <= now) {
        rateBuckets.delete(bucketKey);
      }
    }
    lastPrune = now;
  }
  const bucket = rateBuckets.get(key);
  if (bucket === undefined || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + config.rateLimitWindowMs });
    return true;
  }
  if (bucket.count >= config.rateLimitMax) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function verifySignature(raw: Buffer, signature: string): boolean {
  if (!/^[0-9a-fA-F]{64}$/.test(signature)) {
    return false;
  }
  const expected = createHmac("sha256", config.qpayproWebhookSecret).update(raw).digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

// Valida el cuerpo crudo del webhook de QPayPro y decide si el pago es de un curso o de un certificado.
// '{"event":"payment.succeeded","reference":"ref-123","userId":"u1","courseId":"11111111-1111-4111-8111-111111111111","amountCents":1000,"currency":"GTQ"}' -> { reference: "ref-123", userId: "u1", courseId: "11111111-1111-4111-8111-111111111111", amountCents: 1000, currency: "GTQ", purpose: "course" }
// '{"event":"certificate.succeeded","reference":"cert-1","userId":"u1","courseId":"11111111-1111-4111-8111-111111111111","amountCents":12500,"currency":"GTQ"}' -> { ..., reference: "cert-1", amountCents: 12500, purpose: "certificate" }
// '{"event":"payment.failed",...}' -> httpError(400, "Unsupported webhook event")
// '{"event":"payment.succeeded","reference":"r","userId":"u1","courseId":"11111111-1111-4111-8111-111111111111","amountCents":1000,"currency":"gtq"}' -> httpError(400, "Invalid webhook payload")
// Casos borde: [], null, "texto", amountCents 0/10.5/-1, purpose: "refund", reference de 129 caracteres y userId vacío dan 400; sin "event" se rechaza.
// Reutiliza httpError, uuidPattern, paymentPurposes de pricing.ts y el patrón /^[A-Z]{3}$/; el handler ya aplica verifySignature, rawBodies y withTransaction.
function parseWebhookEvent(payload: unknown): WebhookEvent {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw httpError(400, "Invalid webhook payload");
  }
  const body = payload as Record<string, unknown>;
  if (body.event !== "payment.succeeded" && body.event !== "certificate.succeeded") {
    throw httpError(400, "Unsupported webhook event");
  }
  const purpose =
    "purpose" in body
      ? body.purpose
      : body.event === "certificate.succeeded"
        ? "certificate"
        : "course";
  const { reference, userId, courseId, amountCents, currency } = body;
  if (
    typeof purpose !== "string" ||
    !paymentPurposes.includes(purpose as PaymentPurpose) ||
    typeof reference !== "string" ||
    reference.length < 1 ||
    reference.length > 128 ||
    typeof userId !== "string" ||
    userId.length < 1 ||
    userId.length > 128 ||
    typeof courseId !== "string" ||
    !uuidPattern.test(courseId) ||
    typeof amountCents !== "number" ||
    !Number.isInteger(amountCents) ||
    amountCents <= 0 ||
    typeof currency !== "string" ||
    !/^[A-Z]{3}$/.test(currency)
  ) {
    throw httpError(400, "Invalid webhook payload");
  }
  return { reference, userId, courseId, amountCents, currency, purpose: purpose as PaymentPurpose };
}

async function requireUser(request: FastifyRequest): Promise<string> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
  if (!session) {
    throw httpError(401, "Unauthorized");
  }
  return session.user.id;
}

async function requireAdmin(request: FastifyRequest): Promise<string> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
  if (!session) {
    throw httpError(401, "Unauthorized");
  }
  const role = (session.user as unknown as { role?: string }).role;
  if (role !== "admin") {
    throw httpError(403, "Forbidden");
  }
  return session.user.id;
}

async function requireEnrollment(userId: string, lessonId: string): Promise<void> {
  const rows = await query<{ active: boolean }>(
    "SELECT 1 AS active FROM app.lessons l INNER JOIN app.courses c ON c.id = l.course_id AND c.published = true INNER JOIN app.enrollments e ON e.course_id = l.course_id AND e.user_id = $2 AND e.status = 'active' WHERE l.id = $1",
    [lessonId, userId],
  );
  if (rows.length === 0) {
    throw httpError(403, "Enrollment required");
  }
}

async function assertLessonUnlocked(userId: string, lessonId: string): Promise<void> {
  const lessons = await query<{ id: string; completed: boolean }>(
    "SELECT l.id, COALESCE(p.completed, false) AS completed FROM app.lessons l LEFT JOIN app.lesson_progress p ON p.lesson_id = l.id AND p.user_id = $2 WHERE l.course_id = (SELECT course_id FROM app.lessons WHERE id = $1) ORDER BY l.sort_order, l.created_at",
    [lessonId, userId],
  );
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index === -1) {
    throw httpError(404, "Lesson not found");
  }
  if (lessons.slice(0, index).some((lesson) => lesson.completed === false)) {
    throw httpError(403, "Lección bloqueada");
  }
}

function isoDate(value: Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function toCourse(row: CourseRow) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    priceCents: row.price_cents,
    currency: row.currency,
    published: row.published,
    createdAt: isoDate(row.created_at),
    certificatePriceCents: row.certificate_price_cents,
  };
}

function toLesson(row: LessonRow) {
  return {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    position: row.sort_order,
    bunnyVideoId: row.bunny_video_id ?? "",
    durationSeconds: row.duration_seconds,
    createdAt: isoDate(row.created_at),
  };
}

function toOptions(value: unknown): QuestionOption[] {
  const options: QuestionOption[] = [];
  if (!Array.isArray(value)) {
    return options;
  }
  for (const item of value) {
    if (typeof item !== "object" || item === null || !("id" in item) || !("label" in item)) {
      continue;
    }
    const option = item as { id: unknown; label: unknown };
    if (typeof option.id === "string" && typeof option.label === "string") {
      options.push({ id: option.id, label: option.label });
    }
  }
  return options;
}

function toPublicQuestion(row: QuestionRow) {
  return {
    id: row.id,
    prompt: row.prompt,
    options: toOptions(row.options),
    position: row.sort_order,
  };
}

function toQuestion(row: QuestionRow) {
  return {
    id: row.id,
    lessonId: row.lesson_id,
    prompt: row.prompt,
    options: toOptions(row.options),
    correctOptionId: row.correct_option_id,
    position: row.sort_order,
  };
}

function toEnrollment(row: EnrollmentRow) {
  return {
    id: row.id,
    userId: row.user_id,
    courseId: row.course_id,
    status: row.status,
    enrolledAt: isoDate(row.enrolled_at),
  };
}

const certificateStateSql =
  "SELECT c.title AS course_title, u.name AS user_name, c.certificate_price_cents, (SELECT count(*) FROM app.lessons l WHERE l.course_id = e.course_id) AS total_lessons, (SELECT count(*) FROM app.lesson_progress p WHERE p.completed = true AND p.user_id = e.user_id AND p.lesson_id IN (SELECT l.id FROM app.lessons l WHERE l.course_id = e.course_id)) AS done_lessons, (SELECT count(*) FROM app.payments pay WHERE pay.user_id = e.user_id AND pay.course_id = e.course_id AND pay.purpose = 'certificate' AND pay.status = 'paid') AS paid FROM app.enrollments e JOIN app.courses c ON c.id = e.course_id JOIN auth.\"user\" u ON u.id = e.user_id WHERE e.user_id = $1 AND e.course_id = $2 AND e.status = 'active'";

async function loadCertificateState(userId: string, courseId: string): Promise<CertificateStateRow> {
  const rows = await query<CertificateStateRow>(certificateStateSql, [userId, courseId]);
  const row = rows[0];
  if (!row) {
    throw httpError(404, "Enrollment not found");
  }
  return row;
}

function certificateProgress(row: CertificateStateRow): { completed: boolean; paid: boolean; priceCents: number } {
  const total = Number(row.total_lessons);
  const done = Number(row.done_lessons);
  return {
    completed: total > 0 && done >= total,
    paid: Number(row.paid) > 0,
    priceCents: Number(row.certificate_price_cents) || 0,
  };
}

function certificateAccessFor(row: CertificateStateRow) {
  const { completed, paid, priceCents } = certificateProgress(row);
  return certificateAccess({ coursePriceCents: 0, certificatePriceCents: priceCents, completed, paid });
}

export async function buildApp(): Promise<FastifyInstance> {
  const bodyLimit = (config as unknown as { bodyLimit?: number }).bodyLimit ?? 1048576;
  const app = Fastify({ logger: false, trustProxy: true, bodyLimit });
  registerSchemas(app);

  await app.register(cors, {
    origin: config.corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
  });
  await app.register(formbody);

  app.addContentTypeParser("*", { parseAs: "buffer" }, (request, body, done) => {
    done(null, body);
  });

  app.addHook("preParsing", async (request, reply, payload) => {
    const chunks: Buffer[] = [];
    let received = 0;
    for await (const rawChunk of payload) {
      const chunk: unknown = rawChunk;
      const buffer = Buffer.isBuffer(chunk)
        ? chunk
        : typeof chunk === "string"
          ? Buffer.from(chunk, "utf8")
          : Buffer.from(chunk as Uint8Array);
      received += buffer.length;
      if (received > bodyLimit) {
        throw httpError(413, "Payload too large");
      }
      chunks.push(buffer);
    }
    const raw = Buffer.concat(chunks);
    rawBodies.set(request, raw);
    const stream = Readable.from(raw.length > 0 ? [raw] : []);
    Object.assign(stream, { receivedEncodedLength: raw.length });
    return stream;
  });

  app.addHook("onRequest", async (request) => {
    if (!allowRequest(request.ip)) {
      throw httpError(429, "Too many requests");
    }
  });

  app.addHook("onSend", async (request, reply, payload) => {
    void reply
      .header("X-Content-Type-Options", "nosniff")
      .header("X-Frame-Options", "DENY")
      .header("Referrer-Policy", "no-referrer")
      .header("Cross-Origin-Opener-Policy", "same-origin")
      .header("Cross-Origin-Resource-Policy", "same-origin")
      .header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
      .header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
      .header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
      .header("Cache-Control", "no-store");
    return payload;
  });

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    const statusCode =
      typeof error.statusCode === "number" && error.statusCode >= 400 && error.statusCode < 600
        ? error.statusCode
        : 500;
    const message = statusCode >= 500 ? "Internal Server Error" : error.message;
    void reply.status(statusCode).send({ error: message });
  });

  app.route({
    method: ["GET", "POST"],
    url: "/api/auth/*",
    handler: async (request, reply) => {
      const url = new URL(request.url, config.betterAuthUrl);
      const headers = fromNodeHeaders(request.headers);
      const raw = rawBodies.get(request);
      const hasBody =
        raw !== undefined && raw.length > 0 && request.method !== "GET" && request.method !== "HEAD";
      const response = await auth.handler(
        new Request(url.toString(), {
          method: request.method,
          headers,
          ...(hasBody && raw !== undefined ? { body: raw.toString("utf8") } : {}),
        }),
      );
      reply.status(response.status);
      const setCookies = response.headers.getSetCookie();
      if (setCookies.length > 0) {
        reply.header("set-cookie", setCookies);
      }
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== "set-cookie") {
          reply.header(key, value);
        }
      });
      const body = await response.text();
      return body.length > 0 ? reply.send(body) : reply.send();
    },
  });

  app.get(
    "/health",
    { schema: { response: { 200: { $ref: "health#" }, ...errorResponses } } },
    async () => {
      await query("SELECT 1", []);
      return { status: "ok", uptime: Math.floor(process.uptime()), database: "up" };
    },
  );

  app.get(
    "/api/brand",
    { schema: { response: { 200: { $ref: "brand#" }, ...errorResponses } } },
    async () => readBranding(),
  );

  app.get(
    "/api/courses",
    { schema: { response: { 200: { $ref: "courseList#" }, ...errorResponses } } },
    async () => {
      const rows = await query<CourseRow>(
        "SELECT id, slug, title, description, price_cents, currency, published, created_at FROM app.courses WHERE published = true ORDER BY created_at DESC",
        [],
      );
      return { courses: rows.map(toCourse) };
    },
  );

  app.get(
    "/api/courses/:id/lessons",
    {
      schema: {
        params: { $ref: "idParam#" },
        response: { 200: { $ref: "courseLessonList#" }, ...errorResponses },
      },
    },
    async (request) => {
      const userId = await requireUser(request);
      const { id } = request.params as { id: string };
      const enrolled = await query<{ active: boolean }>(
        "SELECT 1 AS active FROM app.enrollments WHERE course_id = $1 AND user_id = $2 AND status = 'active'",
        [id, userId],
      );
      if (enrolled.length === 0) {
        throw httpError(403, "Enrollment required");
      }
      const rows = await query<{
        id: string;
        title: string;
        sort_order: number;
        duration_seconds: number;
        has_quiz: boolean;
      }>(
        "SELECT l.id, l.title, l.sort_order, l.duration_seconds, EXISTS (SELECT 1 FROM app.questions q WHERE q.lesson_id = l.id) AS has_quiz FROM app.lessons l INNER JOIN app.courses c ON c.id = l.course_id AND c.published = true WHERE l.course_id = $1 ORDER BY l.sort_order, l.created_at",
        [id],
      );
      return {
        lessons: rows.map((row) => ({
          id: row.id,
          title: row.title,
          position: row.sort_order,
          durationSeconds: row.duration_seconds,
          hasQuiz: row.has_quiz,
        })),
      };
    },
  );

  app.get(
    "/api/lessons/:id/video",
    {
      schema: {
        params: { $ref: "idParam#" },
        response: { 200: { $ref: "video#" }, ...errorResponses },
      },
    },
    async (request) => {
      const userId = await requireUser(request);
      const { id } = request.params as { id: string };
      assertUuid(id);
      const rows = await query<VideoRow>(
        "SELECT l.bunny_video_id FROM app.lessons l INNER JOIN app.enrollments e ON e.course_id = l.course_id AND e.user_id = $2 AND e.status = 'active' WHERE l.id = $1",
        [id, userId],
      );
      const videoId = rows[0]?.bunny_video_id;
      if (!videoId) {
        throw httpError(404, "Lesson not found");
      }
      await assertLessonUnlocked(userId, id);
      return signVideo(videoId);
    },
  );

  app.post(
    "/api/lessons/:id/complete",
    {
      schema: {
        params: { $ref: "idParam#" },
        response: { 200: { $ref: "lessonComplete#" }, ...errorResponses },
      },
    },
    async (request) => {
      const userId = await requireUser(request);
      const { id } = request.params as { id: string };
      assertUuid(id);
      await requireEnrollment(userId, id);
      await assertLessonUnlocked(userId, id);
      const questions = await query<{ one: number }>(
        "SELECT 1 FROM app.questions WHERE lesson_id = $1",
        [id],
      );
      if (questions.length > 0) {
        throw httpError(403, "Esta lección tiene cuestionario");
      }
      await query(
        "INSERT INTO app.lesson_progress (user_id, lesson_id, completed, score, updated_at) VALUES ($1,$2,true,100,now()) ON CONFLICT (user_id, lesson_id) DO UPDATE SET completed = true, score = GREATEST(COALESCE(app.lesson_progress.score,0),100), updated_at = now()",
        [userId, id],
      );
      return { lessonId: id, completed: true };
    },
  );

  app.get(
    "/api/lessons/:id/blocks",
    {
      schema: {
        params: { $ref: "idParam#" },
        response: { 200: { $ref: "lessonBlockList#" }, ...errorResponses },
      },
    },
    // Lista los bloques de texto, imagen e interactivos de una lección abierta, en orden, para el alumno inscrito.
    // GET /api/lessons/11111111-1111-4111-8111-111111111111/blocks con sesión, inscripción y lección desbloqueada -> 200 {"blocks":[{"id":"d1","lessonId":"b1","kind":"text","position":1,"payload":{"text":"Hola"},"createdAt":"2026-01-02T03:04:05.000Z"}]}
    // Sin bloques -> 200 {"blocks":[]}
    // Sin sesión -> 401; id "no-es-uuid" -> 400; sin inscripción -> 403 {"error":"Enrollment required"}; lección bloqueada -> 403 {"error":"Lección bloqueada"}
    // Un payload corrupto en la base -> 500 {"error":"Internal Server Error"}.
    // Reutiliza requireUser, assertUuid, requireEnrollment, assertLessonUnlocked, query, toLessonBlock de content.ts y lessonBlockList#; SQL parametrizado "SELECT id, lesson_id, kind, position, payload, created_at FROM app.lesson_blocks WHERE lesson_id = $1 ORDER BY position, created_at".
    async (request) => {
      const userId = await requireUser(request);
      const { id } = request.params as { id: string };
      assertUuid(id);
      await requireEnrollment(userId, id);
      await assertLessonUnlocked(userId, id);
      const rows = await query<LessonBlockRow>(
        "SELECT id, lesson_id, kind, position, payload, created_at FROM app.lesson_blocks WHERE lesson_id = $1 ORDER BY position, created_at",
        [id],
      );
      return { blocks: rows.map(toLessonBlock) };
    },
  );

  app.get(
    "/api/quizzes/:lessonId",
    {
      schema: {
        params: { $ref: "lessonIdParam#" },
        response: { 200: { $ref: "quiz#" }, ...errorResponses },
      },
    },
    async (request) => {
      const userId = await requireUser(request);
      const { lessonId } = request.params as { lessonId: string };
      assertUuid(lessonId);
      await requireEnrollment(userId, lessonId);
      await assertLessonUnlocked(userId, lessonId);
      const rows = await query<QuestionRow>(
        "SELECT id, prompt, options, sort_order FROM app.questions WHERE lesson_id = $1 ORDER BY sort_order",
        [lessonId],
      );
      return { lessonId, questions: rows.map(toPublicQuestion) };
    },
  );

  app.post(
    "/api/quizzes/:lessonId/submit",
    {
      schema: {
        params: { $ref: "lessonIdParam#" },
        body: { $ref: "quizSubmitBody#" },
        response: { 200: { $ref: "quizResult#" }, ...errorResponses },
      },
    },
    async (request) => {
      const userId = await requireUser(request);
      const { lessonId } = request.params as { lessonId: string };
      assertUuid(lessonId);
      await requireEnrollment(userId, lessonId);
      await assertLessonUnlocked(userId, lessonId);
      const { answers } = request.body as QuizSubmitBody;
      const rows = await query<{ id: string; prompt: string; correct_option_id: string }>(
        "SELECT id, prompt, correct_option_id FROM app.questions WHERE lesson_id = $1",
        [lessonId],
      );
      const correct = new Map(rows.map((row) => [row.id, row.correct_option_id]));
      const answered = new Map(answers.map((answer) => [answer.questionId, answer.optionId]));
      let score = 0;
      const hints: string[] = [];
      for (const row of rows) {
        if (answered.get(row.id) === correct.get(row.id)) {
          score += 1;
        } else {
          hints.push(row.prompt);
        }
      }
      const total = rows.length;
      const percent = total === 0 ? 0 : Math.min(100, Math.round((score / total) * 100));
      const passed = percent >= 80;
      await query(
        "INSERT INTO app.lesson_progress (user_id, lesson_id, completed, score, updated_at) VALUES ($1, $2, $3, $4, now()) ON CONFLICT (user_id, lesson_id) DO UPDATE SET completed = app.lesson_progress.completed OR EXCLUDED.completed, score = GREATEST(COALESCE(app.lesson_progress.score, 0), EXCLUDED.score), updated_at = now()",
        [userId, lessonId, passed, percent],
      );
      return { lessonId, percent, passed, hints };
    },
  );

  app.patch(
    "/api/me/name",
    {
      schema: {
        body: { $ref: "profileNameBody#" },
        response: { 200: { $ref: "profileNameResult#" }, ...errorResponses },
      },
    },
    // Actualiza el nombre visible y el que se imprimirá en el certificado, sin tocar correo ni rol.
    // PATCH /api/me/name {"name":"  Ada   Lovelace  "} -> 200 {"name":"Ada Lovelace"}
    // {"name":"María José O'Neill"} -> 200 {"name":"María José O'Neill"}
    // {"name":"a"} -> 400 {"error":"Invalid display name"}; {"name":"<script>x</script>"} -> 400; sin sesión -> 401
    // Casos borde: "", null, 42 y "A".repeat(121) son rechazados por normalizeDisplayName; la respuesta nunca incluye el correo ni el rol.
    // Reutiliza requireUser, normalizeDisplayName de profile.ts, query, httpError y profileNameResult#; SQL "UPDATE auth.\"user\" SET name = $1 WHERE id = $2" siempre parametrizado.
    async (request) => {
      const userId = await requireUser(request);
      const body = request.body as { name: unknown };
      let name: string;
      try {
        name = normalizeDisplayName(body.name);
      } catch {
        throw httpError(400, "Invalid display name");
      }
      await query('UPDATE auth."user" SET name = $1 WHERE id = $2', [name, userId]);
      return { name };
    },
  );

  app.get(
    "/api/progress",
    { schema: { response: { 200: { $ref: "progressList#" }, ...errorResponses } } },
    async (request) => {
      const userId = await requireUser(request);
      const rows = await query<ProgressRow>(
        "SELECT lesson_id, completed, score, updated_at FROM app.lesson_progress WHERE user_id = $1 ORDER BY updated_at DESC",
        [userId],
      );
      return {
        items: rows.map((row) => ({
          lessonId: row.lesson_id,
          completed: row.completed,
          score: row.score ?? 0,
          updatedAt: isoDate(row.updated_at),
        })),
      };
    },
  );

  app.post(
    "/api/payments/qpaypro/webhook",
    { schema: { response: { 200: { $ref: "ok#" }, ...errorResponses } } },
    async (request) => {
      const raw = rawBodies.get(request);
      const signature = request.headers["x-qpaypro-signature"];
      if (raw === undefined || typeof signature !== "string" || !verifySignature(raw, signature)) {
        throw httpError(401, "Invalid signature");
      }
      let payload: unknown;
      try {
        payload = JSON.parse(raw.toString("utf8"));
      } catch {
        throw httpError(400, "Invalid JSON body");
      }
      const event = parseWebhookEvent(payload);
      await withTransaction(async (client) => {
        const courses = await client.query(
          "SELECT price_cents, certificate_price_cents, currency FROM app.courses WHERE id = $1 FOR UPDATE",
          [event.courseId],
        );
        const course = courses.rows[0] as CoursePriceRow | undefined;
        const expected = course === undefined ? 0 : expectedPaymentAmount(event.purpose, course);
        if (course === undefined || expected !== event.amountCents || course.currency !== event.currency) {
          throw httpError(400, "Payment amount mismatch");
        }
        await client.query(
          "INSERT INTO app.payments (user_id, course_id, provider, provider_reference, amount_cents, currency, purpose, status) VALUES ($1, $2, 'qpaypro', $3, $4, $5, $6, 'paid') ON CONFLICT (provider_reference) DO NOTHING",
          [event.userId, event.courseId, event.reference, event.amountCents, event.currency, event.purpose],
        );
        if (event.purpose === "course") {
          await client.query(
            "INSERT INTO app.enrollments (user_id, course_id, status) VALUES ($1, $2, 'active') ON CONFLICT (user_id, course_id) DO UPDATE SET status = 'active'",
            [event.userId, event.courseId],
          );
        }
      });
      return { ok: true };
    },
  );

  app.post(
    "/api/admin/courses",
    {
      schema: {
        body: { $ref: "adminCourseBody#" },
        response: { 201: { $ref: "course#" }, ...errorResponses },
      },
    },
    async (request, reply) => {
      await requireAdmin(request);
      const body = request.body as AdminCourseBody;
      const rows = await query<CourseRow>(
        "INSERT INTO app.courses (slug, title, description, price_cents, currency, published, certificate_price_cents) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, slug, title, description, price_cents, currency, published, certificate_price_cents, created_at",
        [
          body.slug,
          body.title,
          body.description ?? "",
          body.priceCents ?? 0,
          body.currency ?? "GTQ",
          body.published ?? false,
          body.certificatePriceCents ?? 0,
        ],
      );
      const row = rows[0];
      if (!row) {
        throw httpError(500, "Insert failed");
      }
      return reply.status(201).send(toCourse(row));
    },
  );

  app.post(
    "/api/admin/lessons",
    {
      schema: {
        body: { $ref: "adminLessonBody#" },
        response: { 201: { $ref: "lesson#" }, ...errorResponses },
      },
    },
    async (request, reply) => {
      await requireAdmin(request);
      const body = request.body as AdminLessonBody;
      const rows = await query<LessonRow>(
        "INSERT INTO app.lessons (course_id, title, sort_order, bunny_video_id, duration_seconds) VALUES ($1, $2, $3, $4, $5) RETURNING id, course_id, title, sort_order, bunny_video_id, duration_seconds, created_at",
        [body.courseId, body.title, body.position ?? 0, body.bunnyVideoId ?? null, body.durationSeconds ?? 0],
      );
      const row = rows[0];
      if (!row) {
        throw httpError(500, "Insert failed");
      }
      return reply.status(201).send(toLesson(row));
    },
  );

  app.post(
    "/api/admin/lesson-blocks",
    {
      schema: {
        body: { $ref: "adminLessonBlockBody#" },
        response: { 201: { $ref: "lessonBlock#" }, ...errorResponses },
      },
    },
    // Crea un bloque de texto, imagen o contenido interactivo dentro de una lección; solo admin.
    // POST /api/admin/lesson-blocks {"lessonId":"11111111-1111-4111-8111-111111111111","kind":"text","position":1,"payload":{"text":"Hola"}} -> 201 {"id":"d1","lessonId":"...","kind":"text","position":1,"payload":{"text":"Hola"},"createdAt":"..."}
    // {"lessonId":"...","kind":"image","payload":{"src":"/vitaris-mark.jpg","alt":"Marca"}} -> 201 con position 0 por omisión
    // {"lessonId":"...","kind":"image","payload":{"src":"javascript:alert(1)"}} -> 400 {"error":"Invalid block payload"}
    // Sin rol admin -> 403 {"error":"Forbidden"}; posición repetida en la misma lección -> 500; kind distinto de text/image/interactive -> 400 por adminLessonBlockBody#.
    // Reutiliza requireAdmin, parseBlockPayload y toLessonBlock de content.ts, query, httpError y lessonBlock#; INSERT parametrizado con JSON.stringify(payload)::jsonb y RETURNING de todas las columnas.
    async (request, reply) => {
      await requireAdmin(request);
      const body = request.body as AdminLessonBlockBody;
      let payload: BlockPayload;
      try {
        payload = parseBlockPayload(body.kind, body.payload);
      } catch {
        throw httpError(400, "Invalid block payload");
      }
      const rows = await query<LessonBlockRow>(
        "INSERT INTO app.lesson_blocks (lesson_id, kind, position, payload) VALUES ($1, $2, $3, $4::jsonb) RETURNING id, lesson_id, kind, position, payload, created_at",
        [body.lessonId, body.kind, body.position ?? 0, JSON.stringify(payload)],
      );
      const row = rows[0];
      if (!row) {
        throw httpError(500, "Insert failed");
      }
      return reply.status(201).send(toLessonBlock(row));
    },
  );

  app.post(
    "/api/admin/questions",
    {
      schema: {
        body: { $ref: "adminQuestionBody#" },
        response: { 201: { $ref: "question#" }, ...errorResponses },
      },
    },
    async (request, reply) => {
      await requireAdmin(request);
      const body = request.body as AdminQuestionBody;
      const rows = await query<QuestionRow>(
        "INSERT INTO app.questions (lesson_id, prompt, options, correct_option_id, sort_order) VALUES ($1, $2, $3::jsonb, $4, $5) RETURNING id, lesson_id, prompt, options, correct_option_id, sort_order",
        [body.lessonId, body.prompt, JSON.stringify(body.options), body.correctOptionId, body.position ?? 0],
      );
      const row = rows[0];
      if (!row) {
        throw httpError(500, "Insert failed");
      }
      return reply.status(201).send(toQuestion(row));
    },
  );

  app.post(
    "/api/admin/enrollments",
    {
      schema: {
        body: { $ref: "adminEnrollmentBody#" },
        response: { 201: { $ref: "enrollment#" }, ...errorResponses },
      },
    },
    async (request, reply) => {
      await requireAdmin(request);
      const body = request.body as AdminEnrollmentBody;
      const rows = await query<EnrollmentRow>(
        "INSERT INTO app.enrollments (user_id, course_id, status) VALUES ($1, $2, 'active') ON CONFLICT (user_id, course_id) DO UPDATE SET status = 'active' RETURNING id, user_id, course_id, status, enrolled_at",
        [body.userId, body.courseId],
      );
      const row = rows[0];
      if (!row) {
        throw httpError(500, "Insert failed");
      }
      return reply.status(201).send(toEnrollment(row));
    },
  );

  app.post(
    "/api/admin/companies/:id/enroll",
    {
      schema: {
        params: { $ref: "companyIdParam#" },
        body: { $ref: "companyEnrollBody#" },
        response: { 201: { $ref: "companyEnrollment#" }, ...errorResponses },
      },
    },
    async (request, reply) => {
      await requireAdmin(request);
      const { id } = request.params as { id: string };
      assertUuid(id);
      const body = request.body as CompanyEnrollBody;
      const companies = await query<{ id: string }>("SELECT id FROM app.companies WHERE id = $1", [id]);
      if (companies.length === 0) {
        throw httpError(404, "Company not found");
      }

      let created: { user: { id: string } };
      try {
        created = (await auth.api.createUser({
          body: { email: body.email, name: body.name, password: body.password },
          headers: fromNodeHeaders(request.headers),
        })) as { user: { id: string } };
      } catch {
        throw httpError(400, "Could not create user");
      }

      await withTransaction(async (client) => {
        await client.query(
          "INSERT INTO app.company_members (company_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT (company_id, user_id) DO NOTHING",
          [id, created.user.id],
        );
        await client.query(
          "INSERT INTO app.enrollments (user_id, course_id, company_id, status) VALUES ($1, $2, $3, 'active') ON CONFLICT (user_id, course_id) DO UPDATE SET company_id = EXCLUDED.company_id, status = 'active'",
          [created.user.id, body.courseId, id],
        );
      });

      await sendEmail({
        to: body.email,
        subject: "Your account is ready",
        html: "<p>Your company account is ready and your course enrollment is active.</p>",
      });

      return reply.status(201).send({ userId: created.user.id, companyId: id, courseId: body.courseId });
    },
  );

  app.get(
    "/api/certificates/:courseId/status",
    {
      schema: {
        params: { $ref: "courseIdParam#" },
        response: { 200: { $ref: "certificateStatus#" }, ...errorResponses },
      },
    },
    // Indica si el certificado está bloqueado, es gratis, requiere pago o ya se puede descargar, y devuelve el nombre editable.
    // GET /api/certificates/11111111-1111-4111-8111-111111111111/status con curso completo y certificado Q125 sin pagar -> 200 {"status":"payment-required","amountCents":12500,"currency":"GTQ","certificatePriceCents":12500,"displayName":"Gustavo"}
    // Con pago confirmado -> {"status":"ready","amountCents":0,...}; con 1 de 2 lecciones -> {"status":"locked","amountCents":0,...}
    // Con certificate_price_cents 0 -> {"status":"free","amountCents":0,"certificatePriceCents":0,...}
    // Sin inscripción -> 404 {"error":"Enrollment not found"}; sin sesión -> 401; uuid inválido -> 400.
    // Reutiliza requireUser, assertUuid, query, certificateAccess de pricing.ts, certificateCurrency y certificateStatus#; una consulta parametrizada que cuente lecciones, progreso y pagos con purpose='certificate' y status='paid'.
    async (request) => {
      const userId = await requireUser(request);
      const { courseId } = request.params as { courseId: string };
      assertUuid(courseId);
      const row = await loadCertificateState(userId, courseId);
      const access = certificateAccessFor(row);
      return {
        status: access.status,
        amountCents: access.amountCents,
        currency: certificateCurrency,
        certificatePriceCents: certificateProgress(row).priceCents,
        displayName: row.user_name,
      };
    },
  );

  app.post(
    "/api/certificates/:courseId/checkout",
    {
      schema: {
        params: { $ref: "courseIdParam#" },
        response: { 201: { $ref: "certificateCheckout#" }, ...errorResponses },
      },
    },
    // Inicia el pago del certificado: crea un pago pendiente y devuelve la referencia que QPayPro confirmará por webhook.
    // POST /api/certificates/11111111-1111-4111-8111-111111111111/checkout con curso gratis y certificado Q125 -> 201 {"reference":"cert-550e8400-e29b-41d4-a716-446655440000","amountCents":12500,"currency":"GTQ"}
    // Curso incompleto -> 403 {"error":"Course not completed"}; certificado gratis -> 403 {"error":"Certificate is free"}; pago ya registrado -> 403 {"error":"Certificate already paid"}
    // Sin sesión -> 401; uuid inválido -> 400; sin inscripción -> 404 {"error":"Enrollment not found"}.
    // Reutiliza requireUser, assertUuid, query, randomUUID, certificateAccess, certificateCurrency, httpError y certificateCheckout#; INSERT parametrizado en app.payments con purpose='certificate', status='pending' y provider_reference único.
    async (request, reply) => {
      const userId = await requireUser(request);
      const { courseId } = request.params as { courseId: string };
      assertUuid(courseId);
      const row = await loadCertificateState(userId, courseId);
      const { paid, priceCents } = certificateProgress(row);
      const access = certificateAccessFor(row);
      if (access.status === "locked") {
        throw httpError(403, "Course not completed");
      }
      if (!(priceCents > 0)) {
        throw httpError(403, "Certificate is free");
      }
      if (paid) {
        throw httpError(403, "Certificate already paid");
      }
      const reference = `cert-${randomUUID()}`;
      await query(
        "INSERT INTO app.payments (user_id, course_id, provider, provider_reference, amount_cents, currency, purpose, status) VALUES ($1, $2, 'qpaypro', $3, $4, $5, 'certificate', 'pending')",
        [userId, courseId, reference, access.amountCents, certificateCurrency],
      );
      return reply.status(201).send({ reference, amountCents: access.amountCents, currency: certificateCurrency });
    },
  );

  app.get(
    "/api/certificates/:courseId",
    {
      schema: {
        params: { $ref: "courseIdParam#" },
        response: { ...errorResponses },
      },
    },
    // Emite el PDF solo si el curso está completo y, cuando el certificado cuesta, ya está pagado; congela recipient_name al emitir.
    // GET /api/certificates/11111111-1111-4111-8111-111111111111 con 2 de 2 lecciones y certificado gratis -> 200 application/pdf, Content-Disposition attachment; filename="certificate-<courseId>.pdf" y payload que empieza con "%PDF-"
    // Con 1 de 2 lecciones -> 403 {"error":"Course not completed"}; con certificado Q125 sin pagar -> 402 {"error":"Certificate payment required"}
    // Sin inscripción -> 404 {"error":"Enrollment not found"}; sin sesión -> 401; uuid inválido -> 400.
    // Reutiliza requireUser, assertUuid, query, randomUUID, certificateAccess, renderCertificate, readBranding, httpError, isoDate y CertificateStateRow; INSERT en app.certificates con recipient_name y ON CONFLICT (user_id, course_id) DO NOTHING.
    async (request, reply) => {
      const userId = await requireUser(request);
      const { courseId } = request.params as { courseId: string };
      assertUuid(courseId);
      const row = await loadCertificateState(userId, courseId);
      const { completed } = certificateProgress(row);
      if (!completed) {
        throw httpError(403, "Course not completed");
      }
      if (certificateAccessFor(row).status === "payment-required") {
        throw httpError(402, "Certificate payment required");
      }
      await query(
        "INSERT INTO app.certificates (user_id, course_id, serial, recipient_name) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, course_id) DO NOTHING",
        [userId, courseId, randomUUID(), row.user_name],
      );
      const pdf = await renderCertificate({
        recipientName: row.user_name,
        courseTitle: row.course_title,
        issuedAt: new Date(),
        branding: await readBranding(),
      });
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `attachment; filename="certificate-${courseId}.pdf"`)
        .send(pdf);
    },
  );

  return app;
}
