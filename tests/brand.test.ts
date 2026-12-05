import { beforeEach, describe, expect, it, vi } from "vitest";

const fsMock = vi.hoisted(() => ({ readFile: vi.fn() }));

vi.mock("node:fs/promises", () => ({
  readFile: fsMock.readFile,
  default: { readFile: fsMock.readFile },
}));

import { readBranding } from "../apps/api/src/brand.js";

describe("readBranding", () => {
  beforeEach(() => {
    fsMock.readFile.mockReset();
  });

  it("returns every branding field from the json file", async () => {
    fsMock.readFile.mockResolvedValue(
      JSON.stringify({
        name: "Academia",
        tagline: "Aprende",
        logoUrl: "https://example.com/logo.png",
        supportEmail: "hola@example.com",
        certificateTitle: "Certificado",
        certificateIssuer: "Academia",
        primaryColor: "#112233",
        secondaryColor: "#445566",
        accentColor: "#778899",
      }),
    );

    await expect(readBranding()).resolves.toEqual({
      name: "Academia",
      tagline: "Aprende",
      logoUrl: "https://example.com/logo.png",
      supportEmail: "hola@example.com",
      certificateTitle: "Certificado",
      certificateIssuer: "Academia",
      primaryColor: "#112233",
      secondaryColor: "#445566",
      accentColor: "#778899",
    });
  });

  it("fills missing or non-string fields with empty strings", async () => {
    fsMock.readFile.mockResolvedValue(
      JSON.stringify({ name: "Academia", tagline: 42, primaryColor: null, extra: "ignored" }),
    );

    await expect(readBranding()).resolves.toEqual({
      name: "Academia",
      tagline: "",
      logoUrl: "",
      supportEmail: "",
      certificateTitle: "",
      certificateIssuer: "",
      primaryColor: "",
      secondaryColor: "",
      accentColor: "",
    });
  });

  it("drops invalid color values instead of passing them to css", async () => {
    fsMock.readFile.mockResolvedValue(
      JSON.stringify({
        name: "Academia",
        primaryColor: "url(https://example.com/tracker.png)",
        secondaryColor: "#445566",
      }),
    );

    const result = await readBranding();
    expect(result.primaryColor).toBe("");
    expect(result.secondaryColor).toBe("#445566");
  });

  it("drops an invalid accent color instead of passing it to css", async () => {
    fsMock.readFile.mockResolvedValue(
      JSON.stringify({ name: "Academia", accentColor: "url(https://example.com/tracker.png)" }),
    );
    expect((await readBranding()).accentColor).toBe("");

    fsMock.readFile.mockResolvedValue(JSON.stringify({ name: "Academia", accentColor: "javascript:alert(1)" }));
    expect((await readBranding()).accentColor).toBe("");

    fsMock.readFile.mockResolvedValue(JSON.stringify({ name: "Academia", accentColor: "#2CA56" }));
    expect((await readBranding()).accentColor).toBe("");
  });

  it("falls back to the example file when the configured file is missing", async () => {
    fsMock.readFile
      .mockRejectedValueOnce(Object.assign(new Error("missing"), { code: "ENOENT" }))
      .mockResolvedValueOnce(JSON.stringify({ name: "Fallback" }));

    await expect(readBranding()).resolves.toMatchObject({ name: "Fallback", tagline: "" });
    expect(fsMock.readFile).toHaveBeenCalledTimes(2);
  });

  it("rejects files that are not a json object", async () => {
    fsMock.readFile.mockResolvedValue("[]");
    await expect(readBranding()).rejects.toThrow("Branding file must contain a JSON object");

    fsMock.readFile.mockResolvedValue('"text"');
    await expect(readBranding()).rejects.toThrow("Branding file must contain a JSON object");
  });

  it("propagates parse errors and non-ENOENT read errors", async () => {
    fsMock.readFile.mockResolvedValue("{not json");
    await expect(readBranding()).rejects.toThrow();

    fsMock.readFile.mockReset();
    fsMock.readFile.mockRejectedValue(Object.assign(new Error("denied"), { code: "EACCES" }));
    await expect(readBranding()).rejects.toThrow("denied");
    expect(fsMock.readFile).toHaveBeenCalledTimes(1);
  });
});
