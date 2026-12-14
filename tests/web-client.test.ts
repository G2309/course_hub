import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  createLessonBlock,
  getCertificateStatus,
  getLessonBlocks,
  startCertificateCheckout,
  updateProfileName,
} from "../apps/web/src/api.js";

const fetchMock = vi.fn();

function reply(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body,
  } as unknown as Response;
}

const block = {
  id: "d1",
  lessonId: "b1",
  kind: "text",
  position: 1,
  payload: { text: "Hola" },
  createdAt: "2026-01-02T03:04:05.000Z",
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getLessonBlocks", () => {
  it("devuelve los bloques normalizados", async () => {
    fetchMock.mockResolvedValue(reply(200, { blocks: [block] }));
    expect(await getLessonBlocks("b1")).toEqual([block]);
    expect(fetchMock.mock.calls[0][0]).toContain("/api/lessons/b1/blocks");
  });

  it("devuelve una lista vacía", async () => {
    fetchMock.mockResolvedValue(reply(200, { blocks: [] }));
    expect(await getLessonBlocks("b1")).toEqual([]);
  });

  it("descarta bloques inseguros", async () => {
    fetchMock.mockResolvedValue(reply(200, { blocks: [block, { ...block, id: "d2", kind: "image", payload: { src: "javascript:alert(1)" } }] }));
    expect(await getLessonBlocks("b1")).toEqual([block]);
  });

  it("propaga el 403 como ApiError", async () => {
    fetchMock.mockResolvedValue(reply(403, { error: "Enrollment required" }));
    await expect(getLessonBlocks("b1")).rejects.toMatchObject({ status: 403 } satisfies Partial<ApiError>);
  });
});

describe("getCertificateStatus", () => {
  const state = { status: "payment-required", amountCents: 12500, currency: "GTQ", certificatePriceCents: 12500, displayName: "Ada" };

  it("devuelve el estado del certificado", async () => {
    fetchMock.mockResolvedValue(reply(200, state));
    expect(await getCertificateStatus("c1")).toEqual(state);
    expect(fetchMock.mock.calls[0][0]).toContain("/api/certificates/c1/status");
  });

  it("normaliza un estado desconocido y un monto negativo", async () => {
    fetchMock.mockResolvedValue(reply(200, { ...state, status: "otro", amountCents: -1, certificatePriceCents: -1 }));
    expect(await getCertificateStatus("c1")).toMatchObject({ status: "locked", amountCents: 0, certificatePriceCents: 0 });
  });

  it("propaga el 404", async () => {
    fetchMock.mockResolvedValue(reply(404, { error: "Enrollment not found" }));
    await expect(getCertificateStatus("c1")).rejects.toMatchObject({ status: 404 } satisfies Partial<ApiError>);
  });
});

describe("startCertificateCheckout", () => {
  const checkout = { reference: "cert-550e8400-e29b-41d4-a716-446655440000", amountCents: 12500, currency: "GTQ" };

  it("devuelve la referencia de pago", async () => {
    fetchMock.mockResolvedValue(reply(201, checkout));
    expect(await startCertificateCheckout("c1")).toEqual(checkout);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST", body: "{}" });
  });

  it("lanza ApiError 502 con una referencia vacía", async () => {
    fetchMock.mockResolvedValue(reply(201, { ...checkout, reference: "" }));
    await expect(startCertificateCheckout("c1")).rejects.toMatchObject({ status: 502 } satisfies Partial<ApiError>);
  });

  it("lanza ApiError 502 con un monto cero", async () => {
    fetchMock.mockResolvedValue(reply(201, { ...checkout, amountCents: 0 }));
    await expect(startCertificateCheckout("c1")).rejects.toMatchObject({ status: 502 } satisfies Partial<ApiError>);
  });
});

describe("updateProfileName", () => {
  it("guarda con PATCH y devuelve el nombre normalizado", async () => {
    fetchMock.mockResolvedValue(reply(200, { name: "Ada Lovelace" }));
    expect(await updateProfileName("  Ada   Lovelace  ")).toBe("Ada Lovelace");
    expect(fetchMock.mock.calls[0][0]).toContain("/api/me/name");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "PATCH", body: JSON.stringify({ name: "  Ada   Lovelace  " }) });
  });

  it("propaga el 400 de nombre inválido", async () => {
    fetchMock.mockResolvedValue(reply(400, { error: "Invalid display name" }));
    await expect(updateProfileName("a")).rejects.toMatchObject({ status: 400 } satisfies Partial<ApiError>);
  });

  it("lanza ApiError 502 si la respuesta no trae name", async () => {
    fetchMock.mockResolvedValue(reply(200, {}));
    await expect(updateProfileName("Ada")).rejects.toMatchObject({ status: 502 } satisfies Partial<ApiError>);
  });
});

describe("createLessonBlock", () => {
  it("devuelve el bloque creado", async () => {
    fetchMock.mockResolvedValue(reply(201, block));
    const input = { lessonId: "b1", kind: "text" as const, position: 1, payload: { text: "Hola" } };
    expect(await createLessonBlock(input)).toEqual(block);
    expect(fetchMock.mock.calls[0][0]).toContain("/api/admin/lesson-blocks");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST" });
  });

  it("lanza ApiError 502 con un bloque inválido", async () => {
    fetchMock.mockResolvedValue(reply(201, { ...block, kind: "video" }));
    await expect(createLessonBlock({ lessonId: "b1", kind: "text", payload: { text: "Hola" } })).rejects.toMatchObject({
      status: 502,
    } satisfies Partial<ApiError>);
  });
});
