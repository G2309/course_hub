import PDFDocument from "pdfkit";
import type { Branding } from "./brand.js";

export interface CertificateInput {
  recipientName: string;
  courseTitle: string;
  issuedAt: Date;
  branding: Branding;
}

const hexColor = /^#[0-9a-fA-F]{6}$/;

export function renderCertificate(input: CertificateInput): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 56 });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const hasPrimary = hexColor.test(input.branding.primaryColor);
  const hasSecondary = hexColor.test(input.branding.secondaryColor);

  if (hasPrimary) {
    doc.rect(0, 0, doc.page.width, 14).fill(input.branding.primaryColor);
  }
  if (hasSecondary) {
    doc.rect(0, doc.page.height - 14, doc.page.width, 14).fill(input.branding.secondaryColor);
  }

  doc.moveDown(3);
  if (hasPrimary) {
    doc.fillColor(input.branding.primaryColor);
  }
  doc.fontSize(30).text(input.branding.certificateTitle || input.courseTitle, { align: "center" });
  doc.fillColor("black");
  doc.moveDown(2);
  doc.fontSize(14).text("This certifies that", { align: "center" });
  doc.moveDown(1);
  doc.fontSize(24).text(input.recipientName, { align: "center" });
  doc.moveDown(1);
  doc.fontSize(14).text(input.courseTitle, { align: "center" });
  doc.moveDown(2);
  doc.fontSize(12).text(input.issuedAt.toISOString().slice(0, 10), { align: "center" });
  if (input.branding.certificateIssuer !== "") {
    doc.moveDown(2);
    doc.fontSize(12).text(input.branding.certificateIssuer, { align: "center" });
  }

  doc.end();
  return done;
}
