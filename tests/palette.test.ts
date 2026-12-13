import { describe, expect, it } from "vitest";
import { emptyBrand } from "../apps/web/src/brand.js";
import { defaultTokens, derivePaletteTokens, hexColor, shade, tokenCssVars, tokenToCssVar } from "../apps/web/src/palette.js";

const vitaris = { ...emptyBrand, primaryColor: "#0B345A", secondaryColor: "#17A59C", accentColor: "#2CA563" };

describe("shade", () => {
  it("oscurece un color y lo devuelve en mayúsculas", () => {
    expect(shade("#0B345A", 0.75)).toBe("#082744");
    expect(shade("#17A59C", 0.7)).toBe("#10736D");
    expect(shade("#123456", 0.75)).toBe("#0E2741");
  });

  it("valida el patrón hexadecimal", () => {
    expect(hexColor.test("#0B345A")).toBe(true);
    expect(hexColor.test("#fff")).toBe(false);
  });
});

describe("derivePaletteTokens", () => {
  it("deriva hover y texto desde la marca", () => {
    expect(derivePaletteTokens(vitaris)).toEqual({
      primary: "#0B345A",
      primaryHover: "#082744",
      secondary: "#17A59C",
      accent: "#2CA563",
      brandText: "#10736D",
      gold: "#C8960C",
      goldText: "#866206",
      goldSurface: "#F6EBCB",
      surfaceHover: "#EEF3F7",
      surfaceAccent: "#E8F5EE",
      cardAccent: "#2CA563",
      focus: "#0B345A",
    });
  });

  it("cae a los valores Vitaris cuando la marca viene vacía", () => {
    expect(derivePaletteTokens(emptyBrand)).toEqual(defaultTokens);
  });

  it("ignora colores inválidos y normaliza a mayúsculas", () => {
    const tokens = derivePaletteTokens({ ...emptyBrand, primaryColor: "red", accentColor: "#abcdef" });
    expect(tokens.primary).toBe("#0B345A");
    expect(tokens.accent).toBe("#ABCDEF");
    expect(tokens.focus).toBe("#0B345A");
    expect(tokens.primaryHover).toBe("#082744");
  });
});

describe("tokenCssVars", () => {
  it("genera las 12 variables CSS", () => {
    expect(tokenCssVars(defaultTokens)).toEqual({
      "--brand-primary": "#0B345A",
      "--brand-primary-hover": "#072440",
      "--brand-secondary": "#17A59C",
      "--brand-accent": "#2CA563",
      "--brand-text": "#0E7C75",
      "--brand-gold": "#C8960C",
      "--gold-text": "#866206",
      "--gold-surface": "#F6EBCB",
      "--surface-hover": "#EEF3F7",
      "--surface-accent": "#E8F5EE",
      "--card-accent": "#2CA563",
      "--focus": "#0B345A",
    });
  });

  it("omite valores vacíos o que no son hexadecimales", () => {
    const vars = tokenCssVars({ ...defaultTokens, accent: "", primary: "rojo" });
    expect(vars).not.toHaveProperty("--brand-accent");
    expect(vars).not.toHaveProperty("--brand-primary");
    expect(Object.keys(vars)).toHaveLength(10);
  });

  it("mapea todos los tokens a una variable", () => {
    expect(Object.keys(tokenToCssVar)).toHaveLength(12);
  });
});
