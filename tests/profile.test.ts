import { describe, expect, it } from "vitest";
import { displayNameMaxLength, displayNamePattern, normalizeDisplayName } from "../apps/api/src/profile.js";

describe("normalizeDisplayName", () => {
  it("recorta y colapsa espacios", () => {
    expect(normalizeDisplayName("  Ada   Lovelace  ")).toBe("Ada Lovelace");
  });

  it("conserva acentos, apóstrofos y guiones", () => {
    expect(normalizeDisplayName("María José O'Neill")).toBe("María José O'Neill");
    expect(normalizeDisplayName("Ana-María Pérez")).toBe("Ana-María Pérez");
  });

  it("acepta exactamente el máximo de caracteres", () => {
    expect(normalizeDisplayName("A".repeat(displayNameMaxLength)).length).toBe(displayNameMaxLength);
  });

  it.each([
    ["vacío", ""],
    ["un carácter", "a"],
    ["solo espacios", "   "],
    ["html", "<script>alert(1)</script>"],
    ["salto de línea", "Ada\nLovelace"],
    ["demasiado largo", "A".repeat(displayNameMaxLength + 1)],
    ["null", null],
    ["número", 42],
    ["objeto", {}],
  ])("lanza con %s", (_name, value) => {
    expect(() => normalizeDisplayName(value)).toThrow("Invalid display name");
  });

  it("expone el patrón de caracteres permitidos", () => {
    expect(displayNamePattern.test("Ada Lovelace")).toBe(true);
    expect(displayNamePattern.test("Ada <b>")).toBe(false);
  });
});
