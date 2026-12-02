import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type EmailDriver = "console" | "resend";

export interface AppConfig {
  databaseUrl: string;
  betterAuthSecret: string;
  betterAuthUrl: string;
  appName: string;
  trustedOrigins: string[];
  corsOrigins: string[];
  host: string;
  port: number;
  emailDriver: EmailDriver;
  emailFrom: string;
  resendApiKey: string;
  bunnyLibraryId: string;
  bunnyTokenAuthKey: string;
  videoTokenTtlSeconds: number;
  brandingPath: string;
  brandingFallbackPath: string;
  qpayproWebhookSecret: string;
  rateLimitMax: number;
  rateLimitWindowMs: number;
}

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

function requiredString(name: string): string {
  const value = process.env[name];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value.trim();
}

function optionalString(name: string, fallback: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  return value.trim();
}

function requiredSecret(name: string, minLength: number): string {
  const value = requiredString(name);
  if (value.length < minLength) {
    throw new Error(`Environment variable ${name} is too short`);
  }
  return value;
}

function requiredUrl(name: string): string {
  const value = requiredString(name);
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Environment variable ${name} must be a valid URL`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Environment variable ${name} must use http or https`);
  }
  return value;
}

function requiredEmail(name: string): string {
  const value = requiredString(name);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new Error(`Environment variable ${name} must be a valid email address`);
  }
  return value;
}

function optionalInteger(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Environment variable ${name} must be an integer between ${min} and ${max}`);
  }
  return value;
}

function stringList(name: string, fallback: string): string[] {
  const raw = optionalString(name, fallback);
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .map((item) => {
      if (/[\r\n\0]/.test(item)) {
        throw new Error(`Environment variable ${name} contains an invalid value`);
      }
      return item;
    });
}

function enumValue<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
  const value = optionalString(name, fallback);
  if (!allowed.includes(value as T)) {
    throw new Error(`Environment variable ${name} has an unsupported value`);
  }
  return value as T;
}

function jsonFilePath(value: string, name: string): string {
  if (value.includes("\0") || !value.toLowerCase().endsWith(".json")) {
    throw new Error(`Environment variable ${name} must point to a json file`);
  }
  return resolve(repoRoot, value);
}

export function loadConfig(): AppConfig {
  const betterAuthUrl = requiredUrl("BETTER_AUTH_URL");
  const emailDriver = enumValue<EmailDriver>("EMAIL_DRIVER", ["console", "resend"], "console");
  const bunnyLibraryId = requiredString("BUNNY_STREAM_LIBRARY_ID");
  if (!/^\d+$/.test(bunnyLibraryId)) {
    throw new Error("Environment variable BUNNY_STREAM_LIBRARY_ID must be numeric");
  }
  const videoTokenTtlSeconds = optionalInteger("VIDEO_TOKEN_TTL_SECONDS", 3600, 30, 86400);

  return {
    databaseUrl: requiredString("DATABASE_URL"),
    betterAuthSecret: requiredSecret("BETTER_AUTH_SECRET", 32),
    betterAuthUrl,
    appName: requiredString("APP_NAME"),
    trustedOrigins: stringList("TRUSTED_ORIGINS", betterAuthUrl),
    corsOrigins: stringList("CORS_ORIGINS", betterAuthUrl),
    host: optionalString("HOST", "0.0.0.0"),
    port: optionalInteger("PORT", 3000, 1, 65535),
    emailDriver,
    emailFrom: requiredEmail("EMAIL_FROM"),
    resendApiKey: emailDriver === "resend" ? requiredSecret("RESEND_API_KEY", 16) : optionalString("RESEND_API_KEY", ""),
    bunnyLibraryId,
    bunnyTokenAuthKey: requiredSecret("BUNNY_STREAM_TOKEN_AUTH_KEY", 16),
    videoTokenTtlSeconds,
    brandingPath: jsonFilePath(optionalString("BRANDING_PATH", "config/branding.json"), "BRANDING_PATH"),
    brandingFallbackPath: jsonFilePath("config/branding.example.json", "BRANDING_PATH"),
    qpayproWebhookSecret: requiredSecret("QPAYPRO_WEBHOOK_SECRET", 16),
    rateLimitMax: optionalInteger("RATE_LIMIT_MAX", 100, 1, 100000),
    rateLimitWindowMs: optionalInteger("RATE_LIMIT_WINDOW_MS", 60000, 1000, 3600000),
  };
}

export const config = loadConfig();
