import { describe, expect, it } from "vitest";
import { blockKinds, parseBlockPayload, toIso, toLessonBlock } from "../apps/api/src/content.js";

const lessonId = "11111111-1111-4111-8111-111111111111";
const blockId = "22222222-2222-4222-8222-222222222222";

describe("parseBlockPayload", () => {
  it("normaliza un bloque de texto", () => {
    expect(parseBlockPayload("text", { text: "  Hola  " })).toEqual({ text: "Hola" });
  });

  it("acepta una imagen con ruta relativa segura", () => {
    expect(parseBlockPayload("image", { src: "/vitaris-mark.jpg", alt: "Marca" })).toEqual({
      src: "/vitaris-mark.jpg",
      alt: "Marca",
    });
  });

  it("acepta un checklist interactivo", () => {
    const payload = { type: "checklist", prompt: "Marca los pasos", items: [{ id: "i1", label: "Revisar" }] };
    expect(parseBlockPayload("interactive", payload)).toEqual(payload);
  });

  it.each([
    ["src con javascript", "image", { src: "javascript:alert(1)", alt: "" }],
    ["src absoluto externo", "image", { src: "https://otro.example/x.png", alt: "x" }],
    ["src con doble barra", "image", { src: "//attacker.example/t.png", alt: "x" }],
    ["kind desconocido", "video", { text: "Hola" }],
    ["texto vacío", "text", {}],
    ["texto en blanco", "text", { text: "   " }],
    ["interactivo sin items", "interactive", { items: [] }],
    ["interactivo con items vacíos", "interactive", { type: "checklist", prompt: "P", items: [] }],
    ["interactivo con item inválido", "interactive", { type: "checklist", prompt: "P", items: [{ id: "", label: "x" }] }],
    ["payload nulo", "text", null],
    ["payload arreglo", "text", []],
  ])("lanza con %s", (_name, kind, payload) => {
    expect(() => parseBlockPayload(kind as "text", payload)).toThrow("Invalid block payload");
  });

  it("limita los items a 20", () => {
    const items = Array.from({ length: 25 }, (_, index) => ({ id: `i${index}`, label: `Opción ${index}` }));
    const result = parseBlockPayload("interactive", { type: "checklist", prompt: "P", items });
    expect(result).toMatchObject({ type: "checklist", prompt: "P" });
    expect((result as { items: unknown[] }).items).toHaveLength(20);
  });

  it("expone los tres kinds en orden", () => {
    expect(blockKinds).toEqual(["text", "image", "interactive"]);
  });
});

describe("toLessonBlock", () => {
  const row = {
    id: blockId,
    lesson_id: lessonId,
    kind: "text",
    position: 1,
    payload: { text: "Hola" },
    created_at: new Date("2026-01-02T03:04:05.000Z"),
  };

  it("convierte una fila con payload objeto", () => {
    expect(toLessonBlock(row)).toEqual({
      id: blockId,
      lessonId,
      kind: "text",
      position: 1,
      payload: { text: "Hola" },
      createdAt: "2026-01-02T03:04:05.000Z",
    });
  });

  it("convierte un jsonb que llega como cadena", () => {
    expect(toLessonBlock({ ...row, payload: '{"text":"Hola"}' })).toEqual({
      id: blockId,
      lessonId,
      kind: "text",
      position: 1,
      payload: { text: "Hola" },
      createdAt: "2026-01-02T03:04:05.000Z",
    });
  });

  it("acepta created_at como cadena", () => {
    expect(toLessonBlock({ ...row, created_at: "2026-01-02T03:04:05.000Z" }).createdAt).toBe(
      "2026-01-02T03:04:05.000Z",
    );
  });

  it.each([
    ["kind desconocido", { ...row, kind: "video" }],
    ["payload nulo", { ...row, payload: null }],
    ["payload inválido", { ...row, kind: "image", payload: { src: "javascript:alert(1)" } }],
  ])("lanza con %s", (_name, value) => {
    expect(() => toLessonBlock(value)).toThrow("Invalid block payload");
  });

  it("toIso convierte fechas y cadenas", () => {
    expect(toIso(new Date("2026-01-02T03:04:05.000Z"))).toBe("2026-01-02T03:04:05.000Z");
    expect(toIso("2026-01-02T03:04:05.000Z")).toBe("2026-01-02T03:04:05.000Z");
  });
});
