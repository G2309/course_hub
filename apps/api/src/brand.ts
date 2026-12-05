import { readFile } from "node:fs/promises";
import { config } from "./config.js";

export interface Branding {
  name: string;
  tagline: string;
  logoUrl: string;
  supportEmail: string;
  certificateTitle: string;
  certificateIssuer: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
}

const brandingKeys: readonly (keyof Branding)[] = [
  "name",
  "tagline",
  "logoUrl",
  "supportEmail",
  "certificateTitle",
  "certificateIssuer",
  "primaryColor",
  "secondaryColor",
  "accentColor",
];

function isNotFound(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === "ENOENT"
  );
}

const hexColor = /^#[0-9A-Fa-f]{6}$/;

function parseBranding(raw: string): Branding {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Branding file must contain a JSON object");
  }
  const record = parsed as Record<string, unknown>;
  const result = {} as Branding;
  for (const key of brandingKeys) {
    const value = record[key];
    const text = typeof value === "string" ? value : "";
    const isColor = key === "primaryColor" || key === "secondaryColor" || key === "accentColor";
    result[key] = isColor ? (hexColor.test(text) ? text : "") : text;
  }
  return result;
}

export async function readBranding(): Promise<Branding> {
  let raw: string;
  try {
    raw = await readFile(config.brandingPath, "utf8");
  } catch (error) {
    if (!isNotFound(error)) {
      throw error;
    }
    raw = await readFile(config.brandingFallbackPath, "utf8");
  }
  return parseBranding(raw);
}
