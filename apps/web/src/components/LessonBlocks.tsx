import type { ReactNode } from 'react'
import { blockSummary, type LessonBlock } from '../courseContent'

type LessonBlocksProps = {
  blocks: LessonBlock[]
}

export function blockAriaLabel(block: LessonBlock): string {
  return blockSummary(block)
}

// Muestra los bloques de contenido de la lección activa: texto, imágenes seguras y checklist interactivo, sin HTML ni scripts.
// blocks [{ id: 'd1', lessonId: 'b1', kind: 'text', position: 1, payload: { text: 'Hola' }, createdAt: '...' }] -> un párrafo con 'Hola' y aria-label 'Texto'
// blocks [{ ..., kind: 'image', payload: { src: '/vitaris-mark.jpg', alt: 'Marca' } }] -> <img src="/vitaris-mark.jpg" alt="Marca"> con aria-label 'Imagen: Marca'
// blocks [{ ..., kind: 'interactive', payload: { type: 'checklist', prompt: 'Marca', items: [{ id: 'i1', label: 'Revisar' }] } }] -> una lista de checkboxes en español con aria-label 'Contenido interactivo: 1 opciones'
// Casos borde: blocks [] -> null (no se pinta nada); un src que no empieza con '/' se omite; los items se ordenan por lo que llega en payload.items y no se ejecuta ningún evento externo.
// Reutiliza blockAriaLabel, LessonBlock, blockSummary de courseContent.ts y las clases lesson-block/lesson-block-image/lesson-block-check de theme.css; estado local con useState, sin animaciones ni will-change.
export default function LessonBlocks(_props: LessonBlocksProps): ReactNode {
  throw new Error("TODO")
}
