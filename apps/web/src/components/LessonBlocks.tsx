import { useState, type ReactNode } from 'react'
import { blockSummary, safeRelativeSrc, type LessonBlock } from '../courseContent'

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
export default function LessonBlocks({ blocks }: LessonBlocksProps): ReactNode {
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  if (blocks.length === 0) return null

  function toggle(key: string): void {
    setChecked((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <>
      {blocks.map((block) => {
        const label = blockAriaLabel(block)
        if (block.kind === 'text' && 'text' in block.payload) {
          return (
            <div className="lesson-block" key={block.id} aria-label={label}>
              <p>{block.payload.text}</p>
            </div>
          )
        }
        if (block.kind === 'image' && 'src' in block.payload && safeRelativeSrc.test(block.payload.src)) {
          return (
            <div className="lesson-block" key={block.id} aria-label={label}>
              <img className="lesson-block-image" src={block.payload.src} alt={block.payload.alt} />
            </div>
          )
        }
        if (block.kind === 'interactive' && 'type' in block.payload) {
          return (
            <fieldset className="lesson-block" key={block.id} aria-label={label}>
              <legend>{block.payload.prompt}</legend>
              {block.payload.items.map((item) => {
                const key = `${block.id}:${item.id}`
                return (
                  <label className="lesson-block-check" key={key}>
                    <input
                      type="checkbox"
                      checked={checked[key] === true}
                      onChange={() => toggle(key)}
                    />
                    <span>{item.label}</span>
                  </label>
                )
              })}
            </fieldset>
          )
        }
        return null
      })}
    </>
  )
}
