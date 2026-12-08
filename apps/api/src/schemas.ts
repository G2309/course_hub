import type { FastifyInstance } from "fastify";

const uuid = {
  type: "string",
  pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
};

const shortText = { type: "string", minLength: 1, maxLength: 200 };
const email = { type: "string", minLength: 3, maxLength: 320, pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$" };

const sharedSchemas = [
  {
    $id: "error",
    type: "object",
    required: ["error"],
    additionalProperties: false,
    properties: { error: { type: "string" } },
  },
  {
    $id: "ok",
    type: "object",
    required: ["ok"],
    additionalProperties: false,
    properties: { ok: { type: "boolean" } },
  },
  {
    $id: "health",
    type: "object",
    required: ["status", "uptime", "database"],
    additionalProperties: false,
    properties: {
      status: { type: "string" },
      uptime: { type: "number" },
      database: { type: "string" },
    },
  },
  {
    $id: "brand",
    type: "object",
    required: [
      "name",
      "tagline",
      "logoUrl",
      "supportEmail",
      "certificateTitle",
      "certificateIssuer",
      "primaryColor",
      "secondaryColor",
      "accentColor",
    ],
    additionalProperties: false,
    properties: {
      name: { type: "string" },
      tagline: { type: "string" },
      logoUrl: { type: "string" },
      supportEmail: { type: "string" },
      certificateTitle: { type: "string" },
      certificateIssuer: { type: "string" },
      primaryColor: { type: "string" },
      secondaryColor: { type: "string" },
      accentColor: { type: "string" },
    },
  },
  {
    $id: "course",
    type: "object",
    required: ["id", "slug", "title", "description", "priceCents", "currency", "published", "createdAt"],
    additionalProperties: false,
    properties: {
      id: uuid,
      slug: { type: "string" },
      title: { type: "string" },
      description: { type: "string" },
      priceCents: { type: "integer" },
      currency: { type: "string" },
      published: { type: "boolean" },
      createdAt: { type: "string" },
    },
  },
  {
    $id: "courseList",
    type: "object",
    required: ["courses"],
    additionalProperties: false,
    properties: {
      courses: { type: "array", items: { $ref: "course#" } },
    },
  },
  {
    $id: "courseLesson",
    type: "object",
    required: ["id", "title", "position", "durationSeconds", "hasQuiz"],
    additionalProperties: false,
    properties: {
      id: uuid,
      title: { type: "string" },
      position: { type: "integer" },
      durationSeconds: { type: "integer" },
      hasQuiz: { type: "boolean" },
    },
  },
  {
    $id: "courseLessonList",
    type: "object",
    required: ["lessons"],
    additionalProperties: false,
    properties: {
      lessons: { type: "array", items: { $ref: "courseLesson#" } },
    },
  },
  {
    $id: "video",
    type: "object",
    required: ["videoId", "src", "token", "expires"],
    additionalProperties: false,
    properties: {
      videoId: { type: "string" },
      src: { type: "string" },
      token: { type: "string" },
      expires: { type: "integer" },
    },
  },
  {
    $id: "questionOption",
    type: "object",
    required: ["id", "label"],
    additionalProperties: false,
    properties: {
      id: { type: "string" },
      label: { type: "string" },
    },
  },
  {
    $id: "publicQuestion",
    type: "object",
    required: ["id", "prompt", "options", "position"],
    additionalProperties: false,
    properties: {
      id: uuid,
      prompt: { type: "string" },
      options: { type: "array", items: { $ref: "questionOption#" } },
      position: { type: "integer" },
    },
  },
  {
    $id: "quiz",
    type: "object",
    required: ["lessonId", "questions"],
    additionalProperties: false,
    properties: {
      lessonId: uuid,
      questions: { type: "array", items: { $ref: "publicQuestion#" } },
    },
  },
  {
    $id: "quizAnswer",
    type: "object",
    required: ["questionId", "optionId"],
    additionalProperties: false,
    properties: {
      questionId: uuid,
      optionId: { type: "string", minLength: 1, maxLength: 64 },
    },
  },
  {
    $id: "quizSubmitBody",
    type: "object",
    required: ["answers"],
    additionalProperties: false,
    properties: {
      answers: { type: "array", maxItems: 200, items: { $ref: "quizAnswer#" } },
    },
  },
  {
    $id: "quizResult",
    type: "object",
    required: ["lessonId", "percent", "passed", "hints"],
    additionalProperties: false,
    properties: {
      lessonId: uuid,
      percent: { type: "integer" },
      passed: { type: "boolean" },
      hints: { type: "array", items: { type: "string" } },
    },
  },
  {
    $id: "lessonComplete",
    type: "object",
    required: ["lessonId", "completed"],
    additionalProperties: false,
    properties: {
      lessonId: uuid,
      completed: { type: "boolean" },
    },
  },
  {
    $id: "progressItem",
    type: "object",
    required: ["lessonId", "completed", "score", "updatedAt"],
    additionalProperties: false,
    properties: {
      lessonId: uuid,
      completed: { type: "boolean" },
      score: { type: "integer" },
      updatedAt: { type: "string" },
    },
  },
  {
    $id: "progressList",
    type: "object",
    required: ["items"],
    additionalProperties: false,
    properties: {
      items: { type: "array", items: { $ref: "progressItem#" } },
    },
  },
  {
    $id: "idParam",
    type: "object",
    required: ["id"],
    additionalProperties: false,
    properties: { id: uuid },
  },
  {
    $id: "lessonIdParam",
    type: "object",
    required: ["lessonId"],
    additionalProperties: false,
    properties: { lessonId: uuid },
  },
  {
    $id: "courseIdParam",
    type: "object",
    required: ["courseId"],
    additionalProperties: false,
    properties: { courseId: uuid },
  },
  {
    $id: "companyIdParam",
    type: "object",
    required: ["id"],
    additionalProperties: false,
    properties: { id: uuid },
  },
  {
    $id: "adminCourseBody",
    type: "object",
    required: ["slug", "title"],
    additionalProperties: false,
    properties: {
      slug: { type: "string", minLength: 1, maxLength: 128, pattern: "^[a-z0-9-]+$" },
      title: shortText,
      description: { type: "string", maxLength: 2000 },
      priceCents: { type: "integer", minimum: 0 },
      currency: { type: "string", minLength: 3, maxLength: 3 },
      published: { type: "boolean" },
    },
  },
  {
    $id: "questionOptionBody",
    type: "object",
    required: ["id", "label"],
    additionalProperties: false,
    properties: {
      id: { type: "string", minLength: 1, maxLength: 64 },
      label: { type: "string", minLength: 1, maxLength: 500 },
    },
  },
  {
    $id: "adminLessonBody",
    type: "object",
    required: ["courseId", "title"],
    additionalProperties: false,
    properties: {
      courseId: uuid,
      title: shortText,
      position: { type: "integer", minimum: 0 },
      bunnyVideoId: { type: "string", maxLength: 64, pattern: "^[A-Za-z0-9-]*$" },
      durationSeconds: { type: "integer", minimum: 0 },
    },
  },
  {
    $id: "adminQuestionBody",
    type: "object",
    required: ["lessonId", "prompt", "options", "correctOptionId"],
    additionalProperties: false,
    properties: {
      lessonId: uuid,
      prompt: { type: "string", minLength: 1, maxLength: 1000 },
      options: {
        type: "array",
        minItems: 2,
        maxItems: 10,
        items: { $ref: "questionOptionBody#" },
      },
      correctOptionId: { type: "string", minLength: 1, maxLength: 64 },
      position: { type: "integer", minimum: 0 },
    },
  },
  {
    $id: "adminEnrollmentBody",
    type: "object",
    required: ["userId", "courseId"],
    additionalProperties: false,
    properties: {
      userId: { type: "string", minLength: 1, maxLength: 128 },
      courseId: uuid,
    },
  },
  {
    $id: "companyEnrollBody",
    type: "object",
    required: ["email", "name", "password", "courseId"],
    additionalProperties: false,
    properties: {
      email,
      name: shortText,
      password: { type: "string", minLength: 8, maxLength: 128 },
      courseId: uuid,
    },
  },
  {
    $id: "enrollment",
    type: "object",
    required: ["id", "userId", "courseId", "status", "enrolledAt"],
    additionalProperties: false,
    properties: {
      id: uuid,
      userId: { type: "string" },
      courseId: uuid,
      status: { type: "string" },
      enrolledAt: { type: "string" },
    },
  },
  {
    $id: "lesson",
    type: "object",
    required: ["id", "courseId", "title", "position", "bunnyVideoId", "durationSeconds", "createdAt"],
    additionalProperties: false,
    properties: {
      id: uuid,
      courseId: uuid,
      title: { type: "string" },
      position: { type: "integer" },
      bunnyVideoId: { type: "string" },
      durationSeconds: { type: "integer" },
      createdAt: { type: "string" },
    },
  },
  {
    $id: "question",
    type: "object",
    required: ["id", "lessonId", "prompt", "options", "correctOptionId", "position"],
    additionalProperties: false,
    properties: {
      id: uuid,
      lessonId: uuid,
      prompt: { type: "string" },
      options: { type: "array", items: { $ref: "questionOptionBody#" } },
      correctOptionId: { type: "string" },
      position: { type: "integer" },
    },
  },
  {
    $id: "companyEnrollment",
    type: "object",
    required: ["userId", "companyId", "courseId"],
    additionalProperties: false,
    properties: {
      userId: { type: "string" },
      companyId: uuid,
      courseId: uuid,
    },
  },
];

export function registerSchemas(app: FastifyInstance): void {
  for (const schema of sharedSchemas) {
    app.addSchema(schema);
  }
}
