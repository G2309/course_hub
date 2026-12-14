export type BlockKind = 'text' | 'image' | 'interactive'

export interface TextPayload {
  text: string
}

export interface ImagePayload {
  src: string
  alt: string
}

export interface InteractiveItem {
  id: string
  label: string
}

export interface InteractivePayload {
  type: 'checklist'
  prompt: string
  items: InteractiveItem[]
}

export type BlockPayload = TextPayload | ImagePayload | InteractivePayload

export interface LessonBlock {
  id: string
  lessonId: string
  kind: BlockKind
  position: number
  payload: BlockPayload
  createdAt: string
}

export const blockKinds: readonly BlockKind[] = ['text', 'image', 'interactive']

export const blockLabels: Record<BlockKind, string> = {
  text: 'Texto',
  image: 'Imagen',
  interactive: 'Contenido interactivo'
}

export const safeRelativeSrc = /^\/(?!\/)[A-Za-z0-9._/-]+$/

export function recordOf(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null
}

export function textOf(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

export function imageOf(value: unknown): string | null {
  return typeof value === 'string' && safeRelativeSrc.test(value) ? value : null
}

// Convierte una respuesta de GET /api/lessons/:id/blocks en un LessonBlock seguro, o null si el registro no es de confianza.
// ({ id: 'd1', lessonId: 'b1', kind: 'text', position: 1, payload: { text: 'Hola' }, createdAt: '2026-01-02T03:04:05.000Z' }) -> { id: 'd1', lessonId: 'b1', kind: 'text', position: 1, payload: { text: 'Hola' }, createdAt: '2026-01-02T03:04:05.000Z' }
// ({ ..., kind: 'image', payload: { src: '/vitaris-mark.jpg', alt: 'Marca' } }) -> el mismo DTO con payload de imagen
// ({ ..., kind: 'interactive', payload: { type: 'checklist', prompt: 'Marca', items: [{ id: 'i1', label: 'Revisar' }] } }) -> el mismo DTO con payload interactivo
// ({ ..., kind: 'image', payload: { src: 'javascript:alert(1)', alt: '' } }) -> null
// Casos borde: null, [], {}, kind 'video', payload {} y position -1/'2' dan null o se normalizan a 0; los items se limitan a 20 y se descartan los de id/label vacíos; los textos se recortan con textOf.
// Reutiliza recordOf, textOf, imageOf, blockKinds y el patrón de asRecord/asString/safeImageUrl de api.ts; el DTO debe coincidir con lessonBlock# de apps/api/src/schemas.ts.
export function normalizeLessonBlock(record: unknown): LessonBlock | null {
  const source = recordOf(record)
  if (source === null) return null
  const id = textOf(source.id)
  const lessonId = textOf(source.lessonId)
  const kind = blockKinds.find((candidate) => candidate === source.kind)
  if (id === '' || lessonId === '' || kind === undefined) return null
  const payload = normalizePayload(kind, source.payload)
  if (payload === null) return null
  const position = typeof source.position === 'number' && Number.isInteger(source.position) && source.position >= 0
    ? source.position
    : 0
  return { id, lessonId, kind, position, payload, createdAt: textOf(source.createdAt) }
}

function normalizePayload(kind: BlockKind, value: unknown): BlockPayload | null {
  const payload = recordOf(value)
  if (payload === null) return null
  if (kind === 'text') {
    const text = textOf(payload.text)
    return text === '' ? null : { text }
  }
  if (kind === 'image') {
    const src = imageOf(payload.src)
    return src === null ? null : { src, alt: textOf(payload.alt) }
  }
  return normalizeChecklist(payload)
}

function normalizeChecklist(payload: Record<string, unknown>): InteractivePayload | null {
  if (payload.type !== 'checklist') return null
  const prompt = textOf(payload.prompt)
  if (prompt === '') return null
  const items = (Array.isArray(payload.items) ? payload.items : [])
    .map(normalizeInteractiveItem)
    .filter((item): item is InteractiveItem => item !== null)
    .slice(0, 20)
  return { type: 'checklist', prompt, items }
}

function normalizeInteractiveItem(value: unknown): InteractiveItem | null {
  const item = recordOf(value)
  if (item === null) return null
  const id = textOf(item.id)
  const label = textOf(item.label)
  return id === '' || label === '' ? null : { id, label }
}

// Resume un bloque en español para la barra lateral y para lectores de pantalla, sin ejecutar nada del payload.
// Bloque text -> 'Texto'
// Bloque image con alt 'Marca' -> 'Imagen: Marca'
// Bloque interactive con 2 items -> 'Contenido interactivo: 2 opciones'
// Casos borde: image sin alt -> 'Imagen'; interactive sin items -> 'Contenido interactivo: 0 opciones'; nunca incluye el src ni el prompt.
// Reutiliza blockLabels y LessonBlock; se usa en components/LessonBlocks.tsx y en la barra lateral de Course.tsx.
export function blockSummary(block: LessonBlock): string {
  if (block.kind === 'text') return blockLabels.text
  if (block.kind === 'image') {
    const alt = 'alt' in block.payload ? block.payload.alt : ''
    return alt === '' ? blockLabels.image : `${blockLabels.image}: ${alt}`
  }
  const count = 'items' in block.payload ? block.payload.items.length : 0
  return `${blockLabels.interactive}: ${count} opciones`
}
