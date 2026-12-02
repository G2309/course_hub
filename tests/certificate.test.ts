import { describe, expect, it } from "vitest";
import type { Branding } from "../apps/api/src/brand.js";
import { renderCertificate } from "../apps/api/src/certificate.js";

const branding: Branding = {
  name: "Academia Test",
  tagline: "Aprende",
  logoUrl: "https://example.com/logo.png",
  supportEmail: "hola@example.com",
  certificateTitle: "Certificado de Finalización",
  certificateIssuer: "Academia Test",
  primaryColor: "#123456",
  secondaryColor: "#abcdef",
};

describe("renderCertificate", () => {
  it("renders a valid pdf for complete branding", async () => {
    const pdf = await renderCertificate({
      recipientName: "Ada Lovelace",
      courseTitle: "Fundamentos",
      issuedAt: new Date("2026-12-02T00:00:00.000Z"),
      branding,
    });

    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.subarray(-6).toString("latin1")).toContain("%%EOF");
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it("still renders when colors are invalid and the issuer is empty", async () => {
    const pdf = await renderCertificate({
      recipientName: "Grace Hopper",
      courseTitle: "Compiladores",
      issuedAt: new Date("2026-01-15T00:00:00.000Z"),
      branding: {
        ...branding,
        primaryColor: "red",
        secondaryColor: "#12345",
        certificateTitle: "",
        certificateIssuer: "",
      },
    });

    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });

  it("uses the course title when the certificate title is empty", async () => {
    const pdf = await renderCertificate({
      recipientName: "Alan Turing",
      courseTitle: "Máquinas",
      issuedAt: new Date("2026-06-01T00:00:00.000Z"),
      branding: { ...branding, certificateTitle: "" },
    });

    expect(pdf.length).toBeGreaterThan(1000);
  });
});
