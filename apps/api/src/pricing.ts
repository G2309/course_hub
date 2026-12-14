export type CertificateStatus = "locked" | "free" | "payment-required" | "ready";
export type PaymentPurpose = "course" | "certificate";

export interface CertificateAccessInput {
  coursePriceCents: number;
  certificatePriceCents: number;
  completed: boolean;
  paid: boolean;
}

export interface CertificateAccessResult {
  status: CertificateStatus;
  amountCents: number;
}

export interface CoursePriceRow {
  price_cents: number;
  certificate_price_cents: number;
  currency: string;
}

export const certificateCurrency = "GTQ";
export const paymentPurposes: readonly PaymentPurpose[] = ["course", "certificate"];

// Decide si el certificado se puede descargar, si es gratis o si falta pagarlo; amountCents es lo que hay que cobrar.
// ({ coursePriceCents: 0, certificatePriceCents: 12500, completed: true, paid: false }) -> { status: "payment-required", amountCents: 12500 }
// ({ coursePriceCents: 0, certificatePriceCents: 12500, completed: true, paid: true }) -> { status: "ready", amountCents: 0 }
// ({ coursePriceCents: 0, certificatePriceCents: 0, completed: true, paid: false }) -> { status: "free", amountCents: 0 }
// ({ coursePriceCents: 0, certificatePriceCents: 12500, completed: false, paid: true }) -> { status: "locked", amountCents: 0 }
// Casos borde: certificatePriceCents -5 o NaN se tratan como 0 (gratis); completed false gana siempre, incluso si ya pagó.
// Reutiliza certificateCurrency y certificateStatus# de schemas.ts; los handlers de app.ts convierten "locked" en httpError(403, "Course not completed") y "payment-required" en httpError(402, "Certificate payment required").
export function certificateAccess(input: CertificateAccessInput): CertificateAccessResult {
  if (!input.completed) return { status: "locked", amountCents: 0 };
  const price = input.certificatePriceCents;
  if (!Number.isFinite(price) || price <= 0) return { status: "free", amountCents: 0 };
  if (input.paid) return { status: "ready", amountCents: 0 };
  return { status: "payment-required", amountCents: price };
}

// Devuelve el monto en centavos que el webhook debe exigir según el propósito del pago, sin confiar en amountCents del exterior.
// ("course", { price_cents: 50000, certificate_price_cents: 12500, currency: "GTQ" }) -> 50000
// ("certificate", { price_cents: 0, certificate_price_cents: 12500, currency: "GTQ" }) -> 12500
// ("certificate", { price_cents: 0, certificate_price_cents: -1, currency: "GTQ" }) -> 0
// ("refund", { price_cents: 0, certificate_price_cents: 0, currency: "GTQ" }) -> lanza Error("Invalid payment purpose")
// Casos borde: valores undefined/NaN/negativos se normalizan a 0; reutiliza paymentPurposes y el Math.max del patrón de parseWebhookEvent en app.ts.
export function expectedPaymentAmount(purpose: PaymentPurpose, row: CoursePriceRow): number {
  if (!paymentPurposes.includes(purpose)) throw new Error("Invalid payment purpose");
  const cents = purpose === "course" ? row.price_cents : row.certificate_price_cents;
  return Number.isFinite(cents) ? Math.max(0, cents) : 0;
}
