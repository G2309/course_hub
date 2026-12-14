import { createHmac } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  query: vi.fn(),
  withTransaction: vi.fn(),
  getSession: vi.fn(),
  createUser: vi.fn(),
  handler: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock("../apps/api/src/db.js", () => ({
  query: state.query,
  withTransaction: state.withTransaction,
  pool: {},
  closePool: vi.fn(),
}));

vi.mock("../apps/api/src/auth.js", () => ({
  auth: {
    api: { getSession: state.getSession, createUser: state.createUser },
    handler: state.handler,
  },
}));

vi.mock("better-auth/node", () => ({
  fromNodeHeaders: (headers: Record<string, unknown>) => headers,
}));

vi.mock("../apps/api/src/email.js", () => ({
  sendEmail: state.sendEmail,
  escapeHtml: (value: string) => value,
}));

import { buildApp } from "../apps/api/src/app.js";
import { config } from "../apps/api/src/config.js";

const courseId = "11111111-1111-1111-1111-111111111111";
const lessonId = "22222222-2222-2222-2222-222222222222";
const previousLessonId = "99999999-9999-9999-9999-999999999999";
const questionId1 = "33333333-3333-3333-3333-333333333333";
const questionId2 = "44444444-4444-4444-4444-444444444444";
const questionId3 = "55555555-5555-5555-5555-555555555555";
const questionId4 = "66666666-6666-6666-6666-666666666666";
const questionId5 = "77777777-7777-7777-7777-777777777777";
const companyId = "88888888-8888-8888-8888-888888888888";
const userId = "user-1";

interface TxClient {
  query: ReturnType<typeof vi.fn>;
}

let app: FastifyInstance;
let txClient: TxClient;

function asUser(role?: string): void {
  state.getSession.mockResolvedValue({
    user: { id: userId, email: "user@example.com", role },
  });
}

function asEnrolled(): void {
  state.query.mockResolvedValueOnce([{ active: true }]);
}

function asUnlocked(
  rows: { id: string; completed: boolean }[] = [{ id: lessonId, completed: false }],
): void {
  state.query.mockResolvedValueOnce(rows);
}

function sign(raw: string): string {
  return createHmac("sha256", config.qpayproWebhookSecret).update(raw).digest("hex");
}

function webhookBody(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    event: "payment.succeeded",
    reference: "ref-123",
    userId,
    courseId,
    amountCents: 1000,
    currency: "GTQ",
    ...overrides,
  });
}

async function sendWebhook(
  raw: string,
  options: { signature?: string | null; contentType?: string } = {},
) {
  const signature = options.signature === undefined ? sign(raw) : options.signature;
  return app.inject({
    method: "POST",
    url: "/api/payments/qpaypro/webhook",
    headers: {
      "content-type": options.contentType ?? "application/json",
      ...(signature === null ? {} : { "x-qpaypro-signature": signature }),
    },
    payload: raw,
  });
}

beforeAll(async () => {
  app = await buildApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  state.query.mockReset();
  state.query.mockResolvedValue([]);
  txClient = { query: vi.fn().mockResolvedValue({ rows: [] }) };
  state.withTransaction.mockReset();
  state.withTransaction.mockImplementation(async (work: (client: TxClient) => Promise<unknown>) =>
    work(txClient),
  );
  state.getSession.mockReset();
  state.getSession.mockResolvedValue(null);
  state.createUser.mockReset();
  state.handler.mockReset();
  state.sendEmail.mockReset();
  state.sendEmail.mockResolvedValue(undefined);
});

describe("GET /health", () => {
  it("reports the service and database status", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body).toMatchObject({ status: "ok", database: "up" });
    expect(typeof body.uptime).toBe("number");
    expect(state.query).toHaveBeenCalledWith("SELECT 1", []);
  });

  it("returns a generic 500 when the database check fails", async () => {
    state.query.mockRejectedValueOnce(new Error("connection refused"));

    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: "Internal Server Error" });
  });
});

describe("GET /api/brand", () => {
  it("returns the configured branding", async () => {
    const response = await app.inject({ method: "GET", url: "/api/brand" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      name: "Academia Test",
      tagline: "Aprende probando",
      logoUrl: "https://example.com/logo.png",
      supportEmail: "soporte@example.com",
      certificateTitle: "Certificado de Finalización",
      certificateIssuer: "Academia Test",
      primaryColor: "#123456",
      secondaryColor: "#abcdef",
      accentColor: "",
    });
  });
});

describe("GET /api/courses", () => {
  it("maps published course rows", async () => {
    state.query.mockResolvedValueOnce([
      {
        id: courseId,
        slug: "fundamentos",
        title: "Fundamentos",
        description: "Curso base",
        price_cents: 2500,
        currency: "GTQ",
        published: true,
        created_at: new Date("2026-01-02T03:04:05.000Z"),
      },
    ]);

    const response = await app.inject({ method: "GET", url: "/api/courses" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      courses: [
        {
          id: courseId,
          slug: "fundamentos",
          title: "Fundamentos",
          description: "Curso base",
          priceCents: 2500,
          currency: "GTQ",
          published: true,
          createdAt: "2026-01-02T03:04:05.000Z",
        },
      ],
    });
  });

  it("returns an empty list when there are no courses", async () => {
    const response = await app.inject({ method: "GET", url: "/api/courses" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ courses: [] });
  });
});

describe("GET /api/quizzes/:lessonId", () => {
  it("requires a session", async () => {
    const response = await app.inject({ method: "GET", url: `/api/quizzes/${lessonId}` });
    expect(response.statusCode).toBe(401);
    expect(state.query).not.toHaveBeenCalled();
  });

  it("rejects a malformed lesson id", async () => {
    asUser();
    const response = await app.inject({ method: "GET", url: "/api/quizzes/not-a-uuid" });
    expect(response.statusCode).toBe(400);
  });

  it("requires an active enrollment", async () => {
    asUser();
    state.query.mockResolvedValueOnce([]);

    const response = await app.inject({ method: "GET", url: `/api/quizzes/${lessonId}` });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Enrollment required" });
    expect(state.query).toHaveBeenCalledTimes(1);
  });

  it("never exposes correct_option_id", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    state.query.mockResolvedValueOnce([
      {
        id: questionId1,
        prompt: "¿2 + 2?",
        options: [
          { id: "a", label: "4" },
          { id: "b", label: "5" },
        ],
        correct_option_id: "a",
        sort_order: 0,
      },
    ]);

    const response = await app.inject({ method: "GET", url: `/api/quizzes/${lessonId}` });

    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain("correct");
    expect(response.json()).toEqual({
      lessonId,
      questions: [
        {
          id: questionId1,
          prompt: "¿2 + 2?",
          options: [
            { id: "a", label: "4" },
            { id: "b", label: "5" },
          ],
          position: 0,
        },
      ],
    });
  });

  it("drops malformed options and handles a non-array options value", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    state.query.mockResolvedValueOnce([
      {
        id: questionId1,
        prompt: "P1",
        options: [{ id: "a", label: "A" }, { id: 1, label: "B" }, { id: "c" }, "x", null],
        correct_option_id: "a",
        sort_order: 0,
      },
      {
        id: questionId2,
        prompt: "P2",
        options: "not-an-array",
        correct_option_id: "b",
        sort_order: 1,
      },
    ]);

    const response = await app.inject({ method: "GET", url: `/api/quizzes/${lessonId}` });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.questions[0].options).toEqual([{ id: "a", label: "A" }]);
    expect(body.questions[1].options).toEqual([]);
  });

  it("returns an empty question list for a lesson without questions", async () => {
    asUser();
    asEnrolled();
    asUnlocked();

    const response = await app.inject({ method: "GET", url: `/api/quizzes/${lessonId}` });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ lessonId, questions: [] });
  });
});

describe("POST /api/quizzes/:lessonId/submit", () => {
  const url = `/api/quizzes/${lessonId}/submit`;

  it("requires a session", async () => {
    const response = await app.inject({ method: "POST", url, payload: { answers: [] } });
    expect(response.statusCode).toBe(401);
    expect(state.query).not.toHaveBeenCalled();
  });

  it("rejects a body without answers", async () => {
    asUser();
    const response = await app.inject({ method: "POST", url, payload: {} });
    expect(response.statusCode).toBe(400);
  });

  it("requires an active enrollment", async () => {
    asUser();
    state.query.mockResolvedValueOnce([]);

    const response = await app.inject({
      method: "POST",
      url,
      payload: { answers: [{ questionId: questionId1, optionId: "a" }] },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Enrollment required" });
    expect(state.query).toHaveBeenCalledTimes(1);
  });

  it("scores 100 percent when every answer is correct", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    state.query
      .mockResolvedValueOnce([
        { id: questionId1, prompt: "P1", correct_option_id: "a" },
        { id: questionId2, prompt: "P2", correct_option_id: "b" },
      ])
      .mockResolvedValueOnce([]);

    const response = await app.inject({
      method: "POST",
      url,
      payload: {
        answers: [
          { questionId: questionId1, optionId: "a" },
          { questionId: questionId2, optionId: "b" },
        ],
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      lessonId,
      percent: 100,
      passed: true,
      hints: [],
    });
    expect(state.query).toHaveBeenLastCalledWith(
      expect.stringContaining("INSERT INTO app.lesson_progress"),
      [userId, lessonId, true, 100],
    );
  });

  it("scores partial answers and flags the unanswered questions as hints", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    state.query
      .mockResolvedValueOnce([
        { id: questionId1, prompt: "P1", correct_option_id: "a" },
        { id: questionId2, prompt: "P2", correct_option_id: "b" },
        { id: questionId3, prompt: "P3", correct_option_id: "c" },
      ])
      .mockResolvedValueOnce([]);

    const response = await app.inject({
      method: "POST",
      url,
      payload: {
        answers: [
          { questionId: questionId1, optionId: "a" },
          { questionId: questionId2, optionId: "x" },
          { questionId: "99999999-9999-9999-9999-999999999999", optionId: "c" },
        ],
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      lessonId,
      percent: 33,
      passed: false,
      hints: ["P2", "P3"],
    });
    expect(state.query).toHaveBeenLastCalledWith(expect.any(String), [userId, lessonId, false, 33]);
  });

  it("does not inflate the score with repeated answers", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    state.query
      .mockResolvedValueOnce([
        { id: questionId1, prompt: "P1", correct_option_id: "a" },
        { id: questionId2, prompt: "P2", correct_option_id: "b" },
      ])
      .mockResolvedValueOnce([]);

    const response = await app.inject({
      method: "POST",
      url,
      payload: {
        answers: [
          { questionId: questionId1, optionId: "a" },
          { questionId: questionId1, optionId: "a" },
          { questionId: questionId1, optionId: "a" },
          { questionId: questionId2, optionId: "x" },
        ],
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      lessonId,
      percent: 50,
      passed: false,
      hints: ["P2"],
    });
  });

  it("treats the pass threshold as 80 percent", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    const rows = [questionId1, questionId2, questionId3, questionId4, questionId5].map((id) => ({
      id,
      prompt: `Pregunta ${id}`,
      correct_option_id: "a",
    }));
    state.query.mockResolvedValueOnce(rows).mockResolvedValueOnce([]);

    const response = await app.inject({
      method: "POST",
      url,
      payload: {
        answers: rows.slice(0, 4).map((row) => ({ questionId: row.id, optionId: "a" })),
      },
    });

    expect(response.json()).toMatchObject({ lessonId, percent: 80, passed: true });
  });

  it("handles a lesson without questions", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    state.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const response = await app.inject({
      method: "POST",
      url,
      payload: { answers: [] },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      lessonId,
      percent: 0,
      passed: false,
      hints: [],
    });
  });

  it("rejects submitting a quiz for a locked lesson", async () => {
    asUser();
    asEnrolled();
    asUnlocked([
      { id: previousLessonId, completed: false },
      { id: lessonId, completed: false },
    ]);

    const response = await app.inject({
      method: "POST",
      url,
      payload: { answers: [{ questionId: questionId1, optionId: "a" }] },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Lección bloqueada" });
  });
});

describe("POST /api/payments/qpaypro/webhook", () => {
  it("accepts a valid signed payment and activates the enrollment", async () => {
    const raw = webhookBody();
    txClient.query.mockResolvedValueOnce({
      rows: [{ price_cents: 1000, currency: "GTQ" }],
    });

    const response = await sendWebhook(raw);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
    expect(state.withTransaction).toHaveBeenCalledTimes(1);
    expect(txClient.query).toHaveBeenCalledTimes(3);
    expect(txClient.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("SELECT price_cents"),
      [courseId],
    );
    expect(txClient.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("INSERT INTO app.payments"),
      [userId, courseId, "ref-123", 1000, "GTQ", "course"],
    );
    expect(txClient.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("INSERT INTO app.enrollments"),
      [userId, courseId],
    );
  });

  it("activates a certificate payment without enrolling the student", async () => {
    const raw = webhookBody({ event: "certificate.succeeded", reference: "cert-123", amountCents: 12500 });
    txClient.query.mockResolvedValueOnce({
      rows: [{ price_cents: 0, certificate_price_cents: 12500, currency: "GTQ" }],
    });

    const response = await sendWebhook(raw);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
    expect(txClient.query).toHaveBeenCalledTimes(2);
    expect(txClient.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("INSERT INTO app.payments"),
      [userId, courseId, "cert-123", 12500, "GTQ", "certificate"],
    );
    expect(txClient.query).not.toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO app.enrollments"),
      expect.anything(),
    );
  });

  it("rejects a payment whose amount differs from the course price", async () => {
    txClient.query.mockResolvedValueOnce({
      rows: [{ price_cents: 2500, currency: "GTQ" }],
    });

    const response = await sendWebhook(webhookBody({ amountCents: 1000 }));

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: "Payment amount mismatch" });
    expect(state.withTransaction).toHaveBeenCalledTimes(1);
    expect(txClient.query).toHaveBeenCalledTimes(1);
  });

  it("rejects a missing, malformed or wrong signature", async () => {
    const raw = webhookBody();

    expect((await sendWebhook(raw, { signature: null })).statusCode).toBe(401);
    expect((await sendWebhook(raw, { signature: "not-hex" })).statusCode).toBe(401);
    expect((await sendWebhook(raw, { signature: "0".repeat(64) })).statusCode).toBe(401);
    expect((await sendWebhook(raw, { signature: sign(`${raw} `) })).statusCode).toBe(401);
    expect(state.withTransaction).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON even with a valid signature", async () => {
    const raw = "{not json";

    const response = await sendWebhook(raw, { contentType: "text/plain" });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: "Invalid JSON body" });
  });

  it.each([
    ["unsupported event", { event: "payment.failed" }],
    ["array payload", undefined],
    ["bad course id", { courseId: "nope" }],
    ["negative amount", { amountCents: -1 }],
    ["zero amount", { amountCents: 0 }],
    ["fractional amount", { amountCents: 10.5 }],
    ["invalid purpose", { purpose: "refund" }],
    ["lowercase currency", { currency: "gtq" }],
    ["empty reference", { reference: "" }],
    ["too long reference", { reference: "r".repeat(129) }],
    ["missing user", { userId: "" }],
  ])("rejects an invalid payload: %s", async (_name, overrides) => {
    const raw = overrides === undefined ? "[]" : webhookBody(overrides);

    const response = await sendWebhook(raw);

    expect(response.statusCode).toBe(400);
    expect(state.withTransaction).not.toHaveBeenCalled();
  });
});

describe("POST /api/admin/courses", () => {
  const url = "/api/admin/courses";
  const payload = { slug: "nuevo-curso", title: "Curso nuevo" };

  it("requires a session and the admin role", async () => {
    expect((await app.inject({ method: "POST", url, payload })).statusCode).toBe(401);

    asUser("student");
    const forbidden = await app.inject({ method: "POST", url, payload });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json()).toEqual({ error: "Forbidden" });
    expect(state.query).not.toHaveBeenCalled();
  });

  it("creates a course as admin with explicit values", async () => {
    asUser("admin");
    state.query.mockResolvedValueOnce([
      {
        id: courseId,
        slug: "nuevo-curso",
        title: "Curso nuevo",
        description: "Desc",
        price_cents: 500,
        certificate_price_cents: 12500,
        currency: "GTQ",
        published: true,
        created_at: new Date("2026-02-03T00:00:00.000Z"),
      },
    ]);

    const response = await app.inject({
      method: "POST",
      url,
      payload: {
        slug: "nuevo-curso",
        title: "Curso nuevo",
        description: "Desc",
        priceCents: 500,
        certificatePriceCents: 12500,
        currency: "GTQ",
        published: true,
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      id: courseId,
      slug: "nuevo-curso",
      priceCents: 500,
      certificatePriceCents: 12500,
      currency: "GTQ",
      published: true,
      createdAt: "2026-02-03T00:00:00.000Z",
    });
    expect(state.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO app.courses"), [
      "nuevo-curso",
      "Curso nuevo",
      "Desc",
      500,
      "GTQ",
      true,
      12500,
    ]);
  });

  it("applies defaults when optional values are omitted", async () => {
    asUser("admin");
    state.query.mockResolvedValueOnce([
      {
        id: courseId,
        slug: "nuevo-curso",
        title: "Curso nuevo",
        description: "",
        price_cents: 0,
        certificate_price_cents: 0,
        currency: "GTQ",
        published: false,
        created_at: new Date("2026-02-03T00:00:00.000Z"),
      },
    ]);

    const response = await app.inject({ method: "POST", url, payload });

    expect(response.statusCode).toBe(201);
    expect(state.query).toHaveBeenCalledWith(expect.any(String), [
      "nuevo-curso",
      "Curso nuevo",
      "",
      0,
      "GTQ",
      false,
      0,
    ]);
  });

  it("validates the body before creating anything", async () => {
    asUser("admin");

    const response = await app.inject({
      method: "POST",
      url,
      payload: { slug: "Nuevo Curso", title: "Curso" },
    });

    expect(response.statusCode).toBe(400);
    expect(state.query).not.toHaveBeenCalled();
  });

  it("returns 500 when the insert returns no rows", async () => {
    asUser("admin");
    state.query.mockResolvedValueOnce([]);

    const response = await app.inject({ method: "POST", url, payload });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: "Internal Server Error" });
  });
});

describe("POST /api/admin/companies/:id/enroll", () => {
  const url = `/api/admin/companies/${companyId}/enroll`;
  const payload = {
    email: "nuevo@example.com",
    name: "Nuevo Alumno",
    password: "password123",
    courseId,
  };

  it("creates the user with the admin session headers", async () => {
    asUser("admin");
    state.query.mockResolvedValueOnce([{ id: companyId }]);
    state.createUser.mockResolvedValue({ user: { id: "new-user" } });

    const response = await app.inject({
      method: "POST",
      url,
      headers: { "x-admin-session": "yes" },
      payload,
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ userId: "new-user", companyId, courseId });
    const call = state.createUser.mock.calls[0][0] as {
      body: Record<string, unknown>;
      headers: Headers;
    };
    expect(call.body).toEqual({
      email: "nuevo@example.com",
      name: "Nuevo Alumno",
      password: "password123",
    });
    expect(call.headers.get("x-admin-session")).toBe("yes");
    expect(state.withTransaction).toHaveBeenCalledTimes(1);
    expect(state.sendEmail).toHaveBeenCalledTimes(1);
  });
});

describe("GET /api/courses/:id/lessons", () => {
  const url = `/api/courses/${courseId}/lessons`;

  it("devuelve las lecciones ordenadas con su bandera de cuestionario", async () => {
    asUser();
    asEnrolled();
    state.query.mockResolvedValueOnce([
      { id: lessonId, title: "Primera lección", sort_order: 1, duration_seconds: 600, has_quiz: true },
    ]);

    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      lessons: [{ id: lessonId, title: "Primera lección", position: 1, durationSeconds: 600, hasQuiz: true }],
    });
  });

  it("exige sesión iniciada", async () => {
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(401);
  });

  it("exige inscripción activa en el curso", async () => {
    asUser();
    state.query.mockResolvedValueOnce([]);

    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Enrollment required" });
  });

  it("rechaza un identificador que no es uuid", async () => {
    asUser();
    const response = await app.inject({ method: "GET", url: "/api/courses/no-es-uuid/lessons" });
    expect(response.statusCode).toBe(400);
  });
});

describe("GET /api/lessons/:id/video", () => {
  const url = `/api/lessons/${lessonId}/video`;

  it("requires a session", async () => {
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(401);
  });

  it("rejects a malformed id", async () => {
    asUser();
    const response = await app.inject({ method: "GET", url: "/api/lessons/bad/video" });
    expect(response.statusCode).toBe(400);
  });

  it("returns a signed video for an enrolled user", async () => {
    asUser();
    state.query.mockResolvedValueOnce([{ bunny_video_id: "video-abc" }]);
    asUnlocked();

    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.videoId).toBe("video-abc");
    expect(body.src).toContain("https://player.mediadelivery.net/embed/");
    expect(body.src).toContain("/video-abc?");
    expect(body.token).toMatch(/^[0-9a-f]{64}$/);
    expect(Number.isInteger(body.expires)).toBe(true);
    expect(state.query).toHaveBeenCalledWith(expect.stringContaining("app.enrollments"), [
      lessonId,
      userId,
    ]);
  });

  it("returns 404 when the user is not enrolled or the lesson has no video", async () => {
    asUser();
    state.query.mockResolvedValueOnce([]);
    expect((await app.inject({ method: "GET", url })).statusCode).toBe(404);

    state.query.mockResolvedValueOnce([{ bunny_video_id: null }]);
    expect((await app.inject({ method: "GET", url })).statusCode).toBe(404);
  });
});

describe("POST /api/lessons/:id/complete", () => {
  const url = `/api/lessons/${lessonId}/complete`;

  it("completes a lesson without questions", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    state.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const response = await app.inject({ method: "POST", url, payload: {} });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ lessonId, completed: true });
    expect(state.query).toHaveBeenLastCalledWith(
      expect.stringContaining("INSERT INTO app.lesson_progress"),
      [userId, lessonId],
    );
  });

  it("rejects completing a lesson with a quiz", async () => {
    asUser();
    asEnrolled();
    asUnlocked();
    state.query.mockResolvedValueOnce([{ one: 1 }]);

    const response = await app.inject({ method: "POST", url, payload: {} });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Esta lección tiene cuestionario" });
  });

  it("rejects completing a locked lesson", async () => {
    asUser();
    asEnrolled();
    asUnlocked([
      { id: previousLessonId, completed: false },
      { id: lessonId, completed: false },
    ]);

    const response = await app.inject({ method: "POST", url, payload: {} });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Lección bloqueada" });
  });
});

describe("GET /api/certificates/:courseId", () => {
  const url = `/api/certificates/${courseId}`;

  function certificateRow(total: string, done: string, price = 0, paid = "0") {
    return {
      course_title: "Fundamentos",
      user_name: "Ada Lovelace",
      certificate_price_cents: price,
      total_lessons: total,
      done_lessons: done,
      paid,
    };
  }

  it("requires a session and a valid course id", async () => {
    expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);

    asUser();
    expect((await app.inject({ method: "GET", url: "/api/certificates/nope" })).statusCode).toBe(400);
  });

  it("returns 404 when the user is not enrolled", async () => {
    asUser();
    state.query.mockResolvedValueOnce([]);

    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: "Enrollment not found" });
  });

  it.each([
    ["incomplete course", certificateRow("3", "2")],
    ["course without lessons", certificateRow("0", "0")],
  ])("forbids the certificate for an %s", async (_name, row) => {
    asUser();
    state.query.mockResolvedValueOnce([row]);

    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Course not completed" });
  });

  it("requires payment when the certificate has a price", async () => {
    asUser();
    state.query.mockResolvedValueOnce([certificateRow("2", "2", 12500, "0")]);

    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(402);
    expect(response.json()).toEqual({ error: "Certificate payment required" });
  });

  it("returns a pdf once every lesson is completed", async () => {
    asUser();
    state.query.mockResolvedValueOnce([certificateRow("2", "2", 12500, "1")]).mockResolvedValueOnce([]);

    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("application/pdf");
    expect(response.headers["content-disposition"]).toBe(
      `attachment; filename="certificate-${courseId}.pdf"`,
    );
    expect(response.rawPayload.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(state.query).toHaveBeenLastCalledWith(
      expect.stringMatching(/INSERT INTO app\.certificates[\s\S]*ON CONFLICT \(user_id, course_id\) DO NOTHING/),
      [userId, courseId, expect.stringMatching(/^[0-9a-f-]{36}$/), "Ada Lovelace"],
    );
  });
});
