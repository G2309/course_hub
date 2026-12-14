import { describe, expect, it } from "vitest";
import { certificateAccess, certificateCurrency, expectedPaymentAmount, paymentPurposes } from "../apps/api/src/pricing.js";

const base = { coursePriceCents: 0, certificatePriceCents: 12500, completed: true, paid: false };

describe("certificateAccess", () => {
  it("pide pago cuando el curso es gratis pero el certificado cuesta", () => {
    expect(certificateAccess(base)).toEqual({ status: "payment-required", amountCents: 12500 });
  });

  it("ya se puede descargar cuando el certificado está pagado", () => {
    expect(certificateAccess({ ...base, paid: true })).toEqual({ status: "ready", amountCents: 0 });
  });

  it("es gratis cuando no hay precio de certificado", () => {
    expect(certificateAccess({ ...base, certificatePriceCents: 0 })).toEqual({ status: "free", amountCents: 0 });
  });

  it("bloquea si el curso no está completo, incluso si ya pagó", () => {
    expect(certificateAccess({ ...base, completed: false, paid: true })).toEqual({ status: "locked", amountCents: 0 });
  });

  it.each([
    ["precio negativo", -5],
    ["precio NaN", Number.NaN],
  ])("trata %s como gratis", (_name, price) => {
    expect(certificateAccess({ ...base, certificatePriceCents: price })).toEqual({ status: "free", amountCents: 0 });
  });

  it("no deja de ser gratis porque el curso tenga precio", () => {
    expect(certificateAccess({ ...base, coursePriceCents: 50000, certificatePriceCents: 0 })).toEqual({
      status: "free",
      amountCents: 0,
    });
  });

  it("sigue siendo gratis aunque ya exista un pago", () => {
    expect(certificateAccess({ ...base, certificatePriceCents: 0, paid: true })).toEqual({
      status: "free",
      amountCents: 0,
    });
  });
});

describe("expectedPaymentAmount", () => {
  const row = { price_cents: 50000, certificate_price_cents: 12500, currency: "GTQ" };

  it("usa el precio del curso para un pago de curso", () => {
    expect(expectedPaymentAmount("course", row)).toBe(50000);
  });

  it("usa el precio del certificado para un pago de certificado", () => {
    expect(expectedPaymentAmount("certificate", row)).toBe(12500);
  });

  it("normaliza valores inválidos a cero", () => {
    expect(expectedPaymentAmount("certificate", { ...row, certificate_price_cents: -1 })).toBe(0);
    expect(expectedPaymentAmount("course", { ...row, price_cents: Number.NaN })).toBe(0);
  });

  it("rechaza un propósito desconocido", () => {
    expect(() => expectedPaymentAmount("refund" as "course", row)).toThrow("Invalid payment purpose");
  });

  it("expone los propósitos y la moneda", () => {
    expect(paymentPurposes).toEqual(["course", "certificate"]);
    expect(certificateCurrency).toBe("GTQ");
  });
});
