import { describe, expect, it, vi } from "vitest";

const baseEnv: Record<string, string | undefined> = {
  DATABASE_URL: "postgres://user:password@localhost:5432/course_hub",
  BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
  BETTER_AUTH_URL: "http://localhost:3000",
  APP_NAME: "Course Hub Test",
  TRUSTED_ORIGINS: "",
  CORS_ORIGINS: "",
  HOST: "",
  PORT: "",
  EMAIL_DRIVER: "console",
  EMAIL_FROM: "no-reply@example.com",
  RESEND_API_KEY: "",
  BUNNY_STREAM_LIBRARY_ID: "123456",
  BUNNY_STREAM_TOKEN_AUTH_KEY: "0123456789abcdef",
  VIDEO_TOKEN_TTL_SECONDS: "",
  BRANDING_PATH: "config/branding.example.json",
  QPAYPRO_WEBHOOK_SECRET: "0123456789abcdef",
  RATE_LIMIT_MAX: "",
  RATE_LIMIT_WINDOW_MS: "",
};

function applyEnv(overrides: Record<string, string | undefined> = {}): void {
  const merged = { ...baseEnv, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

async function loadConfigModule(overrides: Record<string, string | undefined> = {}) {
  applyEnv(overrides);
  vi.resetModules();
  return import("../apps/api/src/config.js");
}

describe("loadConfig", () => {
  it("applies defaults when optional variables are empty", async () => {
    const { config } = await loadConfigModule();

    expect(config.databaseUrl).toBe(baseEnv.DATABASE_URL);
    expect(config.betterAuthUrl).toBe("http://localhost:3000");
    expect(config.trustedOrigins).toEqual(["http://localhost:3000"]);
    expect(config.corsOrigins).toEqual(["http://localhost:3000"]);
    expect(config.host).toBe("0.0.0.0");
    expect(config.port).toBe(3000);
    expect(config.emailDriver).toBe("console");
    expect(config.resendApiKey).toBe("");
    expect(config.videoTokenTtlSeconds).toBe(3600);
    expect(config.rateLimitMax).toBe(100);
    expect(config.rateLimitWindowMs).toBe(60000);
    expect(config.brandingPath.endsWith("config/branding.example.json")).toBe(true);
    expect(config.brandingFallbackPath.endsWith("config/branding.example.json")).toBe(true);
  });

  it("parses explicit custom values and trims list entries", async () => {
    const { config } = await loadConfigModule({
      PORT: "8080",
      HOST: "127.0.0.1",
      TRUSTED_ORIGINS: " http://a.example, http://b.example ,, ",
      CORS_ORIGINS: "http://c.example",
      VIDEO_TOKEN_TTL_SECONDS: "30",
      RATE_LIMIT_MAX: "5",
      RATE_LIMIT_WINDOW_MS: "1000",
      BRANDING_PATH: "tests/fixtures/branding.json",
    });

    expect(config.port).toBe(8080);
    expect(config.host).toBe("127.0.0.1");
    expect(config.trustedOrigins).toEqual(["http://a.example", "http://b.example"]);
    expect(config.corsOrigins).toEqual(["http://c.example"]);
    expect(config.videoTokenTtlSeconds).toBe(30);
    expect(config.rateLimitMax).toBe(5);
    expect(config.rateLimitWindowMs).toBe(1000);
    expect(config.brandingPath.endsWith("tests/fixtures/branding.json")).toBe(true);
  });

  it("requires the RESEND_API_KEY when the resend driver is selected", async () => {
    await expect(
      loadConfigModule({ EMAIL_DRIVER: "resend", RESEND_API_KEY: "" }),
    ).rejects.toThrow("Missing required environment variable RESEND_API_KEY");

    const { config } = await loadConfigModule({
      EMAIL_DRIVER: "resend",
      RESEND_API_KEY: "resend-key-0123456789",
    });
    expect(config.emailDriver).toBe("resend");
    expect(config.resendApiKey).toBe("resend-key-0123456789");
  });

  it.each([
    ["DATABASE_URL", { DATABASE_URL: undefined }, "Missing required environment variable DATABASE_URL"],
    ["BETTER_AUTH_URL", { BETTER_AUTH_URL: "not a url" }, "must be a valid URL"],
    ["BETTER_AUTH_URL", { BETTER_AUTH_URL: "ftp://example.com" }, "must use http or https"],
    [
      "BETTER_AUTH_SECRET",
      { BETTER_AUTH_SECRET: "too-short" },
      "Environment variable BETTER_AUTH_SECRET is too short",
    ],
    ["EMAIL_FROM", { EMAIL_FROM: "not-an-email" }, "must be a valid email address"],
    ["EMAIL_DRIVER", { EMAIL_DRIVER: "smtp" }, "has an unsupported value"],
    [
      "BUNNY_STREAM_LIBRARY_ID",
      { BUNNY_STREAM_LIBRARY_ID: "abc" },
      "BUNNY_STREAM_LIBRARY_ID must be numeric",
    ],
    [
      "BUNNY_STREAM_TOKEN_AUTH_KEY",
      { BUNNY_STREAM_TOKEN_AUTH_KEY: "short" },
      "BUNNY_STREAM_TOKEN_AUTH_KEY is too short",
    ],
    [
      "QPAYPRO_WEBHOOK_SECRET",
      { QPAYPRO_WEBHOOK_SECRET: "short" },
      "QPAYPRO_WEBHOOK_SECRET is too short",
    ],
    ["PORT", { PORT: "0" }, "must be an integer between 1 and 65535"],
    ["PORT", { PORT: "70000" }, "must be an integer between 1 and 65535"],
    ["PORT", { PORT: "3.5" }, "must be an integer between 1 and 65535"],
    [
      "VIDEO_TOKEN_TTL_SECONDS",
      { VIDEO_TOKEN_TTL_SECONDS: "29" },
      "must be an integer between 30 and 86400",
    ],
    ["BRANDING_PATH", { BRANDING_PATH: "config/branding.yaml" }, "must point to a json file"],
    ["BRANDING_PATH", { BRANDING_PATH: "config/bra\0nding.json" }, "must point to a json file"],
    [
      "TRUSTED_ORIGINS",
      { TRUSTED_ORIGINS: "http://ok.example,http://bad\n.example" },
      "contains an invalid value",
    ],
  ])("rejects invalid %s", async (_name, overrides, message) => {
    await expect(loadConfigModule(overrides)).rejects.toThrow(message);
  });
});
