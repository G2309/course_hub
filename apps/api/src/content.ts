export type BlockKind = "text" | "image" | "interactive";

export interface TextPayload {
  text: string;
}

export interface ImagePayload {
  src: string;
  alt: string;
}

export interface InteractiveItem {
  id: string;
  label: string;
}

export interface InteractivePayload {
  type: "checklist";
  prompt: string;
  items: InteractiveItem[];
}

export type BlockPayload = TextPayload | ImagePayload | InteractivePayload;

export interface LessonBlockRow {
  id: string;
  lesson_id: string;
  kind: string;
  position: number;
  payload: unknown;
  created_at: Date | string;
}

export interface LessonBlock {
  id: string;
  lessonId: string;
  kind: BlockKind;
  position: number;
  payload: BlockPayload;
  createdAt: string;
}

export const blockKinds: readonly BlockKind[] = ["text", "image", "interactive"];
export const safeRelativeSrc = /^\/(?!\/)[A-Za-z0-9._/-]+$/;

export function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

// Valida el payload externo de un bloque y lo deja con la forma exacta de su kind; lanza Error("Invalid block payload") si no es válido.
// ("text", { text: "  Hola  " }) -> { text: "Hola" }
// ("image", { src: "/vitaris-mark.jpg", alt: "Marca" }) -> { src: "/vitaris-mark.jpg", alt: "Marca" }
// ("image", { src: "javascript:alert(1)", alt: "" }) -> lanza Error("Invalid block payload")
// ("interactive", { type: "checklist", prompt: "Marca los pasos", items: [{ id: "i1", label: "Revisar" }] }) -> { type: "checklist", prompt: "Marca los pasos", items: [{ id: "i1", label: "Revisar" }] }
// Casos borde: ("text", {}) y ("interactive", { items: [] }) y ("video", {}) lanzan; los valores se recortan con trim y los items se limitan a 20 con id/label no vacíos.
// Reutiliza blockKinds, safeRelativeSrc y el patrón de validación de parseWebhookEvent en app.ts (typeof, Array.isArray, /^[A-Z]{3}$/).
function invalidBlockPayload(): never {
  throw new Error("Invalid block payload");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown): string {
  if (typeof value !== "string") return invalidBlockPayload();
  const text = value.trim();
  return text.length > 0 ? text : invalidBlockPayload();
}

export function parseBlockPayload(kind: BlockKind, value: unknown): BlockPayload {
  if (!blockKinds.includes(kind) || !isRecord(value)) return invalidBlockPayload();
  if (kind === "text") return { text: requiredText(value.text) };
  if (kind === "image") {
    const src = requiredText(value.src);
    if (!safeRelativeSrc.test(src) || typeof value.alt !== "string") return invalidBlockPayload();
    return { src, alt: value.alt.trim() };
  }
  if (value.type !== "checklist") return invalidBlockPayload();
  const prompt = requiredText(value.prompt);
  const rawItems = value.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) return invalidBlockPayload();
  const items = rawItems.slice(0, 20).map((item) => {
    if (!isRecord(item)) return invalidBlockPayload();
    return { id: requiredText(item.id), label: requiredText(item.label) };
  });
  return { type: "checklist", prompt, items };
}

// Convierte una fila de app.lesson_blocks en el DTO público lessonBlock#, validando el payload antes de devolverlo.
// ({ id: "d1", lesson_id: "b1", kind: "text", position: 1, payload: { text: "Hola" }, created_at: new Date("2026-01-02T03:04:05.000Z") }) -> { id: "d1", lessonId: "b1", kind: "text", position: 1, payload: { text: "Hola" }, createdAt: "2026-01-02T03:04:05.000Z" }
// ({ ..., payload: '{"text":"Hola"}', ... }) -> el mismo DTO, porque pg puede devolver jsonb como cadena
// ({ ..., kind: "video", ... }) -> lanza Error("Invalid block payload")
// ({ ..., payload: null, ... }) -> lanza Error("Invalid block payload")
// Reutiliza parseBlockPayload, toIso y blockKinds de este módulo; el DTO debe coincidir con lessonBlock# de schemas.ts.
export function toLessonBlock(row: LessonBlockRow): LessonBlock {
  if (!blockKinds.includes(row.kind as BlockKind)) return invalidBlockPayload();
  let payload = row.payload;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload) as unknown;
    } catch {
      return invalidBlockPayload();
    }
  }
  return {
    id: row.id,
    lessonId: row.lesson_id,
    kind: row.kind as BlockKind,
    position: Number(row.position),
    payload: parseBlockPayload(row.kind as BlockKind, payload),
    createdAt: toIso(row.created_at),
  };
}
