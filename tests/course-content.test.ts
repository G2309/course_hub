import { describe, expect, it } from "vitest";
import { blockKinds, blockLabels, blockSummary, imageOf, normalizeLessonBlock, recordOf, textOf } from "../apps/web/src/courseContent.js";

const base = {
  id: "d1",
  lessonId: "b1",
  kind: "text",
  position: 1,
  payload: { text: "Hola" },
  createdAt: "2026-01-02T03:04:05.000Z",
};

describe("normalizeLessonBlock", () => {
  it("normaliza un bloque de texto", () => {
    expect(normalizeLessonBlock(base)).toEqual(base);
  });

  it("normaliza una imagen con alt", () => {
    const record = { ...base, kind: "image", payload: { src: "/vitaris-mark.jpg", alt: "Marca" } };
    expect(normalizeLessonBlock(record)).toEqual(record);
  });

  it("normaliza un checklist interactivo", () => {
    const payload = { type: "checklist", prompt: "Marca", items: [{ id: "i1", label: "Revisar" }] };
    expect(normalizeLessonBlock({ ...base, kind: "interactive", payload })).toEqual({ ...base, kind: "interactive", payload });
  });

  it("normaliza posiciones inválidas a cero", () => {
    expect(normalizeLessonBlock({ ...base, position: "2" })?.position).toBe(0);
    expect(normalizeLessonBlock({ ...base, position: -1 })?.position).toBe(0);
  });

  it.each([
    ["null", null],
    ["arreglo", []],
    ["objeto vacío", {}],
    ["kind desconocido", { ...base, kind: "video" }],
    ["payload vacío", { ...base, payload: {} }],
    ["src con javascript", { ...base, kind: "image", payload: { src: "javascript:alert(1)", alt: "" } }],
    ["src externo", { ...base, kind: "image", payload: { src: "https://otro.example/x.png", alt: "x" } }],
    ["src con doble barra", { ...base, kind: "image", payload: { src: "//attacker.example/t.png", alt: "x" } }],
    ["sin id", { ...base, id: "" }],
    ["sin lessonId", { ...base, lessonId: "" }],
  ])("devuelve null con %s", (_name, value) => {
    expect(normalizeLessonBlock(value)).toBeNull();
  });

  it("limita los items a 20 y descarta los inválidos", () => {
    const items = Array.from({ length: 25 }, (_, index) => ({ id: `i${index}`, label: `Opción ${index}` }));
    items.push({ id: "", label: "Sin id" });
    const result = normalizeLessonBlock({ ...base, kind: "interactive", payload: { type: "checklist", prompt: "P", items } });
    expect((result?.payload as { items: unknown[] }).items).toHaveLength(20);
  });
});

describe("blockSummary", () => {
  it("resume texto", () => {
    expect(blockSummary(normalizeLessonBlock(base)!)).toBe("Texto");
  });

  it("resume imagen con alt", () => {
    const block = normalizeLessonBlock({ ...base, kind: "image", payload: { src: "/vitaris-mark.jpg", alt: "Marca" } })!;
    expect(blockSummary(block)).toBe("Imagen: Marca");
  });

  it("resume imagen sin alt", () => {
    const block = normalizeLessonBlock({ ...base, kind: "image", payload: { src: "/vitaris-mark.jpg", alt: "" } })!;
    expect(blockSummary(block)).toBe("Imagen");
  });

  it("resume interactivo con dos items", () => {
    const payload = { type: "checklist", prompt: "Marca", items: [{ id: "i1", label: "Uno" }, { id: "i2", label: "Dos" }] };
    const block = normalizeLessonBlock({ ...base, kind: "interactive", payload })!;
    expect(blockSummary(block)).toBe("Contenido interactivo: 2 opciones");
  });

  it("resume interactivo sin items", () => {
    const block = normalizeLessonBlock({ ...base, kind: "interactive", payload: { type: "checklist", prompt: "P", items: [] } })!;
    expect(blockSummary(block)).toBe("Contenido interactivo: 0 opciones");
  });
});

describe("helpers y constantes", () => {
  it("expone kinds y etiquetas en español", () => {
    expect(blockKinds).toEqual(["text", "image", "interactive"]);
    expect(blockLabels.interactive).toBe("Contenido interactivo");
  });

  it("valida registros, textos e imágenes", () => {
    expect(recordOf({ a: 1 })).toEqual({ a: 1 });
    expect(recordOf([])).toBeNull();
    expect(textOf("  hola  ", 4)).toBe("hola");
    expect(imageOf("/vitaris-mark.jpg")).toBe("/vitaris-mark.jpg");
    expect(imageOf("javascript:alert(1)")).toBeNull();
    expect(imageOf("//attacker.example/t.png")).toBeNull();
  });
});
