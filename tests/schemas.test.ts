import Fastify, { type FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { registerSchemas } from "../apps/api/src/schemas.js";

const uuid = "11111111-2222-3333-4444-555555555555";

describe("registerSchemas", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = Fastify({ logger: false });
    registerSchemas(app);

    app.post(
      "/admin-courses",
      {
        schema: {
          body: { $ref: "adminCourseBody#" },
          response: { 201: { $ref: "course#" } },
        },
      },
      async (request, reply) => {
        const body = request.body as Record<string, unknown>;
        return reply.status(201).send({
          id: uuid,
          slug: body.slug,
          title: body.title,
          description: body.description ?? "",
          priceCents: body.priceCents ?? 0,
          currency: body.currency ?? "GTQ",
          certificatePriceCents: body.certificatePriceCents ?? 0,
          published: body.published ?? false,
          createdAt: new Date().toISOString(),
        });
      },
    );

    app.post(
      "/quiz-submit",
      { schema: { body: { $ref: "quizSubmitBody#" } } },
      async () => ({ ok: true }),
    );

    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("registers every shared schema by id", () => {
    for (const id of [
      "error",
      "ok",
      "health",
      "brand",
      "course",
      "courseList",
      "video",
      "quiz",
      "quizSubmitBody",
      "quizResult",
      "lessonComplete",
      "progressList",
      "adminCourseBody",
      "adminLessonBody",
      "adminQuestionBody",
      "adminEnrollmentBody",
      "companyEnrollBody",
      "lesson",
      "question",
      "enrollment",
      "lessonBlockPayload",
      "lessonBlock",
      "lessonBlockList",
      "adminLessonBlockBody",
      "certificateStatus",
      "certificateCheckout",
      "profileNameBody",
      "profileNameResult",
    ]) {
      expect(app.getSchema(id), `schema ${id}`).toBeDefined();
    }
  });

  it("accepts a minimal valid admin course body and applies defaults", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/admin-courses",
      payload: { slug: "curso-nuevo", title: "Curso nuevo" },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      slug: "curso-nuevo",
      title: "Curso nuevo",
      description: "",
      priceCents: 0,
      currency: "GTQ",
      published: false,
    });
  });

  it("accepts the certificate price in the admin course body", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/admin-courses",
      payload: { slug: "curso", title: "Curso", certificatePriceCents: 12500 },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ certificatePriceCents: 12500 });
  });

  it("rejects a negative certificate price", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/admin-courses",
      payload: { slug: "curso", title: "Curso", certificatePriceCents: -1 },
    });
    expect(response.statusCode).toBe(400);
  });

  it("rejects an invalid slug and missing fields, and strips extra properties", async () => {
    const invalidSlug = await app.inject({
      method: "POST",
      url: "/admin-courses",
      payload: { slug: "Slug Invalido", title: "Curso" },
    });
    expect(invalidSlug.statusCode).toBe(400);

    const missingTitle = await app.inject({
      method: "POST",
      url: "/admin-courses",
      payload: { slug: "curso" },
    });
    expect(missingTitle.statusCode).toBe(400);

    const extra = await app.inject({
      method: "POST",
      url: "/admin-courses",
      payload: { slug: "curso", title: "Curso", extra: true },
    });
    expect(extra.statusCode).toBe(201);
    expect(extra.json()).not.toHaveProperty("extra");

    const negativePrice = await app.inject({
      method: "POST",
      url: "/admin-courses",
      payload: { slug: "curso", title: "Curso", priceCents: -1 },
    });
    expect(negativePrice.statusCode).toBe(400);
  });

  it("validates quiz submissions", async () => {
    const empty = await app.inject({
      method: "POST",
      url: "/quiz-submit",
      payload: { answers: [] },
    });
    expect(empty.statusCode).toBe(200);

    const invalidQuestionId = await app.inject({
      method: "POST",
      url: "/quiz-submit",
      payload: { answers: [{ questionId: "nope", optionId: "a" }] },
    });
    expect(invalidQuestionId.statusCode).toBe(400);

    const tooMany = await app.inject({
      method: "POST",
      url: "/quiz-submit",
      payload: {
        answers: Array.from({ length: 201 }, () => ({ questionId: uuid, optionId: "a" })),
      },
    });
    expect(tooMany.statusCode).toBe(400);

    const missingAnswers = await app.inject({
      method: "POST",
      url: "/quiz-submit",
      payload: {},
    });
    expect(missingAnswers.statusCode).toBe(400);
  });
});
