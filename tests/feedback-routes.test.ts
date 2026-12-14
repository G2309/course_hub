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

const userId = "user-1";
const courseId = "11111111-1111-4111-8111-111111111111";
const lessonId = "22222222-2222-4222-8222-222222222222";
const blockId = "33333333-3333-4333-8333-333333333333";

const db = {
  enrolled: true,
  lessons: [{ id: lessonId, completed: false }] as Array<{ id: string; completed: boolean }>,
  blocks: [] as Array<Record<string, unknown>>,
  questions: 0,
  state: null as Record<string, unknown> | null,
  blockRow: null as Record<string, unknown> | null,
  updated: true,
};

const certificateState = {
  course_title: "Fundamentos",
  user_name: "Ada Lovelace",
  certificate_price_cents: 12500,
  total_lessons: "2",
  done_lessons: "2",
  paid: "0",
};

const blockRow = {
  id: blockId,
  lesson_id: lessonId,
  kind: "text",
  position: 1,
  payload: { text: "Hola" },
  created_at: new Date("2026-01-02T03:04:05.000Z"),
};

function asUser(role = "student"): void {
  state.getSession.mockResolvedValue({ user: { id: userId, email: "user@example.com", role } });
}

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  db.enrolled = true;
  db.lessons = [{ id: lessonId, completed: false }];
  db.blocks = [];
  db.questions = 0;
  db.state = null;
  db.blockRow = null;
  db.updated = true;
  state.query.mockReset();
  state.query.mockImplementation(async (sql: string) => {
    if (sql.includes("INNER JOIN app.enrollments")) return db.enrolled ? [{ active: true }] : [];
    if (sql.includes("LEFT JOIN app.lesson_progress")) return db.lessons;
    if (sql.includes("FROM app.lesson_blocks")) return db.blocks;
    if (sql.includes("FROM app.questions")) return db.questions > 0 ? [{ one: 1 }] : [];
    if (sql.includes('UPDATE auth."user"')) return db.updated ? [{ name: "Ada Lovelace" }] : [];
    if (sql.includes("INSERT INTO app.lesson_blocks")) return db.blockRow === null ? [] : [db.blockRow];
    return db.state === null ? [] : [db.state];
  });
  state.withTransaction.mockReset();
  state.withTransaction.mockImplementation(async (work: (client: unknown) => Promise<unknown>) => work({ query: vi.fn() }));
  state.getSession.mockReset();
  state.getSession.mockResolvedValue(null);
  state.createUser.mockReset();
  state.handler.mockReset();
  state.sendEmail.mockReset();
});

describe("GET /api/lessons/:id/blocks", () => {
  const url = `/api/lessons/${lessonId}/blocks`;

  it("exige sesión", async () => {
    expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);
  });

  it("rechaza un id que no es uuid", async () => {
    asUser();
    expect((await app.inject({ method: "GET", url: "/api/lessons/nope/blocks" })).statusCode).toBe(400);
  });

  it("exige inscripción activa", async () => {
    asUser();
    db.enrolled = false;
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Enrollment required" });
  });

  it("bloquea una lección con la anterior incompleta", async () => {
    asUser();
    db.lessons = [{ id: "44444444-4444-4444-8444-444444444444", completed: false }, { id: lessonId, completed: false }];
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Lección bloqueada" });
  });

  it("devuelve los bloques validados", async () => {
    asUser();
    db.blocks = [blockRow];
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      blocks: [{
        id: blockId,
        lessonId,
        kind: "text",
        position: 1,
        payload: { text: "Hola" },
        createdAt: "2026-01-02T03:04:05.000Z",
      }],
    });
  });

  it("devuelve una lista vacía cuando no hay bloques", async () => {
    asUser();
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ blocks: [] });
  });
});

describe("POST /api/admin/lesson-blocks", () => {
  const url = "/api/admin/lesson-blocks";
  const payload = { lessonId, kind: "text", position: 1, payload: { text: "Hola" } };

  it("exige sesión y rol admin", async () => {
    expect((await app.inject({ method: "POST", url, payload })).statusCode).toBe(401);
    asUser();
    const response = await app.inject({ method: "POST", url, payload });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Forbidden" });
  });

  it("rechaza un kind que no está en el schema", async () => {
    asUser("admin");
    expect((await app.inject({ method: "POST", url, payload: { ...payload, kind: "video" } })).statusCode).toBe(400);
  });

  it("rechaza un payload inseguro", async () => {
    asUser("admin");
    const response = await app.inject({
      method: "POST",
      url,
      payload: { lessonId, kind: "image", payload: { src: "javascript:alert(1)" } },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: "Invalid block payload" });
  });

  it("crea el bloque y lo devuelve", async () => {
    asUser("admin");
    db.blockRow = blockRow;
    const response = await app.inject({ method: "POST", url, payload });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ id: blockId, lessonId, kind: "text", position: 1, payload: { text: "Hola" } });
  });
});

describe("PATCH /api/me/name", () => {
  const url = "/api/me/name";

  it("exige sesión", async () => {
    expect((await app.inject({ method: "PATCH", url, payload: { name: "Ada Lovelace" } })).statusCode).toBe(401);
  });

  it("rechaza un nombre inválido", async () => {
    asUser();
    const response = await app.inject({ method: "PATCH", url, payload: { name: "a" } });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: "Invalid display name" });
  });

  it("guarda el nombre normalizado con SQL parametrizado", async () => {
    asUser();
    const response = await app.inject({ method: "PATCH", url, payload: { name: "  Ada   Lovelace  " } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ name: "Ada Lovelace" });
    expect(state.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE auth."user"'), ["Ada Lovelace", userId]);
  });
});

describe("GET /api/certificates/:courseId/status", () => {
  const url = `/api/certificates/${courseId}/status`;

  it("exige sesión y uuid válido", async () => {
    expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);
    asUser();
    expect((await app.inject({ method: "GET", url: "/api/certificates/nope/status" })).statusCode).toBe(400);
  });

  it("devuelve 404 sin inscripción", async () => {
    asUser();
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: "Enrollment not found" });
  });

  it("pide pago para un curso gratis con certificado de Q125", async () => {
    asUser();
    db.state = { ...certificateState };
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: "payment-required",
      amountCents: 12500,
      currency: "GTQ",
      certificatePriceCents: 12500,
      displayName: "Ada Lovelace",
    });
  });

  it("marca listo cuando el certificado está pagado", async () => {
    asUser();
    db.state = { ...certificateState, paid: "1" };
    expect((await app.inject({ method: "GET", url })).json()).toMatchObject({ status: "ready", amountCents: 0 });
  });

  it("marca gratis cuando no hay precio de certificado", async () => {
    asUser();
    db.state = { ...certificateState, certificate_price_cents: 0 };
    expect((await app.inject({ method: "GET", url })).json()).toMatchObject({ status: "free", amountCents: 0 });
  });

  it("bloquea si el curso está incompleto", async () => {
    asUser();
    db.state = { ...certificateState, done_lessons: "1", paid: "1" };
    expect((await app.inject({ method: "GET", url })).json()).toMatchObject({ status: "locked", amountCents: 0 });
  });
});

describe("POST /api/certificates/:courseId/checkout", () => {
  const url = `/api/certificates/${courseId}/checkout`;

  it("exige sesión y uuid válido", async () => {
    expect((await app.inject({ method: "POST", url, payload: {} })).statusCode).toBe(401);
    asUser();
    expect((await app.inject({ method: "POST", url: "/api/certificates/nope/checkout", payload: {} })).statusCode).toBe(400);
  });

  it("devuelve 404 sin inscripción", async () => {
    asUser();
    expect((await app.inject({ method: "POST", url, payload: {} })).statusCode).toBe(404);
  });

  it("rechaza el pago si el curso está incompleto", async () => {
    asUser();
    db.state = { ...certificateState, done_lessons: "1" };
    const response = await app.inject({ method: "POST", url, payload: {} });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Course not completed" });
  });

  it("rechaza el pago de un certificado gratis", async () => {
    asUser();
    db.state = { ...certificateState, certificate_price_cents: 0 };
    const response = await app.inject({ method: "POST", url, payload: {} });
    expect(response.json()).toEqual({ error: "Certificate is free" });
  });

  it("rechaza un certificado ya pagado", async () => {
    asUser();
    db.state = { ...certificateState, paid: "1" };
    const response = await app.inject({ method: "POST", url, payload: {} });
    expect(response.json()).toEqual({ error: "Certificate already paid" });
  });

  it("crea el pago pendiente y devuelve la referencia", async () => {
    asUser();
    db.state = { ...certificateState };
    const response = await app.inject({ method: "POST", url, payload: {} });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      reference: expect.stringMatching(/^cert-[0-9a-f-]{36}$/),
      amountCents: 12500,
      currency: "GTQ",
    });
    expect(state.query).toHaveBeenCalledWith(expect.stringMatching(/INSERT INTO app\.payments[\s\S]*'pending'/), [
      userId,
      courseId,
      expect.stringMatching(/^cert-/),
      12500,
      "GTQ",
    ]);
  });
});

describe("GET /api/certificates/:courseId", () => {
  const url = `/api/certificates/${courseId}`;

  it("exige sesión y uuid válido", async () => {
    expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);
    asUser();
    expect((await app.inject({ method: "GET", url: "/api/certificates/nope" })).statusCode).toBe(400);
  });

  it("devuelve 404 sin inscripción", async () => {
    asUser();
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: "Enrollment not found" });
  });

  it("rechaza un curso incompleto", async () => {
    asUser();
    db.state = { ...certificateState, done_lessons: "1" };
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "Course not completed" });
  });

  it("pide el pago del certificado antes de emitir", async () => {
    asUser();
    db.state = { ...certificateState };
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(402);
    expect(response.json()).toEqual({ error: "Certificate payment required" });
  });

  it("emite el pdf y congela el nombre del destinatario", async () => {
    asUser();
    db.state = { ...certificateState, paid: "1" };
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("application/pdf");
    expect(response.headers["content-disposition"]).toBe(`attachment; filename="certificate-${courseId}.pdf"`);
    expect(response.rawPayload.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(state.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO app.certificates"),
      expect.arrayContaining([userId, courseId, "Ada Lovelace"]),
    );
  });

  it("emite el pdf de un certificado gratis sin pago", async () => {
    asUser();
    db.state = { ...certificateState, certificate_price_cents: 0 };
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(200);
    expect(response.rawPayload.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });
});
