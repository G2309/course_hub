import { afterEach, describe, expect, it, vi } from "vitest";
import { escapeHtml, sendEmail } from "../apps/api/src/email.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  process.env.EMAIL_DRIVER = "console";
});

describe("escapeHtml", () => {
  it("escapes every dangerous character", () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;",
    );
  });

  it("leaves plain text untouched", () => {
    expect(escapeHtml("")).toBe("");
    expect(escapeHtml("Hola mundo 123")).toBe("Hola mundo 123");
  });
});

describe("sendEmail with the console driver", () => {
  it("writes the message to stdout without calling fetch", async () => {
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await sendEmail({ to: "alumno@example.com", subject: "Hola", html: "<p>Hola</p>" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(write).toHaveBeenCalledTimes(1);
    const line = String(write.mock.calls[0]?.[0]);
    expect(line).toContain("to=alumno@example.com");
    expect(line).toContain("subject=Hola");
    expect(line).toContain("driver=console");
  });
});

describe("sendEmail with the resend driver", () => {
  async function loadResendDriver() {
    process.env.EMAIL_DRIVER = "resend";
    process.env.RESEND_API_KEY = "resend-key-0123456789";
    vi.resetModules();
    return import("../apps/api/src/email.js");
  }

  it("posts the message to the resend api", async () => {
    const { sendEmail: resendSendEmail } = await loadResendDriver();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);

    await resendSendEmail({ to: "alumno@example.com", subject: "Hola", html: "<p>Hola</p>" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer resend-key-0123456789",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init.body))).toEqual({
      from: "no-reply@example.com",
      to: ["alumno@example.com"],
      subject: "Hola",
      html: "<p>Hola</p>",
    });
  });

  it("throws when resend responds with an error status", async () => {
    const { sendEmail: resendSendEmail } = await loadResendDriver();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 422 }));

    await expect(
      resendSendEmail({ to: "alumno@example.com", subject: "Hola", html: "<p>Hola</p>" }),
    ).rejects.toThrow("Email delivery failed with status 422");
  });
});
