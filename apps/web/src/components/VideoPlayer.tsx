import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { errorMessage, getPlayback } from '../api'

type VideoPlayerProps = {
  lessonId: string
  email: string
}

const frameStyle: CSSProperties = {
  boxSizing: 'border-box',
  position: 'relative',
  width: '100%',
  aspectRatio: '16 / 9',
  overflow: 'hidden',
  background: 'Canvas',
  border: '1px solid GrayText'
}

const iframeStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  border: 0
}

const watermarkStyle: CSSProperties = {
  position: 'absolute',
  right: '0.5rem',
  bottom: '0.5rem',
  padding: '0.15rem 0.4rem',
  fontSize: '0.75rem',
  background: 'Canvas',
  color: 'CanvasText',
  border: '1px solid GrayText',
  borderRadius: '0.25rem',
  opacity: 0.85,
  pointerEvents: 'none'
}

export default function VideoPlayer({ lessonId, email }: VideoPlayerProps) {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setUrl('')
    setError('')
    setLoading(true)
    getPlayback(lessonId)
      .then((playback) => {
        if (active) setUrl(playback.url)
      })
      .catch((cause: unknown) => {
        if (active) setError(errorMessage(cause))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [lessonId, attempt])

  return (
    <div>
      <div style={frameStyle}>
        {url !== '' && (
          <iframe
            src={url}
            title="Video de la lección"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            style={iframeStyle}
          />
        )}
        {email !== '' && <span style={watermarkStyle} aria-hidden="true">{email}</span>}
      </div>
      {loading && <p>Cargando video</p>}
      {error !== '' && (
        <div role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
        </div>
      )}
    </div>
  )
}
