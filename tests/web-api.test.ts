import { afterEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "../apps/web/src/api.js";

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
