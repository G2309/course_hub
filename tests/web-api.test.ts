import { afterEach, describe, expect, it, vi } from "vitest";

import { apiUrl, isValidEmail, safeImageUrl } from "../apps/web/src/api.js";

describe("apiUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("usa el proxy relativo cuando VITE_API_URL esta vacio", () => {
    vi.stubEnv("VITE_API_URL", "");
    expect(apiUrl("/brand")).toBe("/api/brand");
    expect(apiUrl("/courses?published=true")).toBe("/api/courses?published=true");
  });

  it("cae al proxy relativo cuando VITE_API_URL no esta definida", () => {
    vi.stubEnv("VITE_API_URL", undefined);
    expect(apiUrl("/brand")).toBe("/api/brand");
  });

  it("apunta al origen publico de la API cuando se configura", () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.com");
    expect(apiUrl("/brand")).toBe("https://api.example.com/api/brand");
    expect(apiUrl("/courses")).toBe("https://api.example.com/api/courses");
  });

  it("descarta barras finales y rutas extras", () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.com/api/");
    expect(apiUrl("/brand")).toBe("https://api.example.com/api/brand");
  });

  it("conserva el puerto del origen", () => {
    vi.stubEnv("VITE_API_URL", "http://localhost:3000");
    expect(apiUrl("/health")).toBe("http://localhost:3000/api/health");
  });

  it("rechaza esquemas que no sean http o https", () => {
    vi.stubEnv("VITE_API_URL", "javascript:alert(1)");
    expect(apiUrl("/brand")).toBe("/api/brand");
  });

  it("rechaza valores que no son URLs", () => {
    vi.stubEnv("VITE_API_URL", "no-es-una-url");
    expect(apiUrl("/brand")).toBe("/api/brand");
  });
});

describe("safeImageUrl", () => {
  it("acepta rutas del mismo origen", () => {
    expect(safeImageUrl("/vitaris-mark.jpg")).toBe("/vitaris-mark.jpg");
    expect(safeImageUrl("  /vitaris-mark.jpg  ")).toBe("/vitaris-mark.jpg");
  });

  it("acepta URLs http y https", () => {
    expect(safeImageUrl("https://cdn.example.com/logo.png")).toBe("https://cdn.example.com/logo.png");
    expect(safeImageUrl("http://localhost:8080/logo.png")).toBe("http://localhost:8080/logo.png");
  });

  it("devuelve vacio para valores vacios", () => {
    expect(safeImageUrl("")).toBe("");
    expect(safeImageUrl("   ")).toBe("");
  });

  it("rechaza esquemas peligrosos", () => {
    expect(safeImageUrl("javascript:alert(1)")).toBe("");
    expect(safeImageUrl("data:image/png;base64,AAAA")).toBe("");
    expect(safeImageUrl("file:///etc/passwd")).toBe("");
  });

  it("rechaza URLs relativas a otro origen y texto que no es URL", () => {
    expect(safeImageUrl("//evil.example.com/x.png")).toBe("");
    expect(safeImageUrl("no-es-una-url")).toBe("");
  });

  it("rechaza barras invertidas y caracteres de control en la ruta", () => {
    expect(safeImageUrl("/\\evil.example.com/x.png")).toBe("");
    expect(safeImageUrl("/\t/evil.example.com/x.png")).toBe("");
    expect(safeImageUrl("/\n/evil.example.com/x.png")).toBe("");
    expect(safeImageUrl("/\0/x.png")).toBe("");
  });

  it("rechaza userinfo en la URL", () => {
    expect(safeImageUrl("https://user:pass@cdn.example.com/logo.png")).toBe("");
    expect(safeImageUrl("https://user@cdn.example.com/logo.png")).toBe("");
  });
});

describe("isValidEmail", () => {
  it("acepta correos con formato normal", () => {
    expect(isValidEmail("persona@vitaris.com")).toBe(true);
    expect(isValidEmail("nombre.apellido@empresa.com.gt")).toBe(true);
  });

  it("ignora espacios y saltos alrededor", () => {
    expect(isValidEmail("  persona@vitaris.com  ")).toBe(true);
    expect(isValidEmail("\npersona@vitaris.com\n")).toBe(true);
  });

  it("rechaza valores vacíos o sin arroba", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("   ")).toBe(false);
    expect(isValidEmail("sin-arroba")).toBe(false);
  });

  it("rechaza partes incompletas y dominios sin punto", () => {
    expect(isValidEmail("@vitaris.com")).toBe(false);
    expect(isValidEmail("persona@")).toBe(false);
    expect(isValidEmail("persona@vitaris")).toBe(false);
  });

  it("rechaza arrobas repetidas y espacios internos", () => {
    expect(isValidEmail("persona@@vitaris.com")).toBe(false);
    expect(isValidEmail("per sona@vitaris.com")).toBe(false);
    expect(isValidEmail("persona@vitar is.com")).toBe(false);
  });
});
