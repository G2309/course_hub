import { useEffect, useState } from 'react'
import { errorMessage, getPlayback } from '../api'

type VideoPlayerProps = {
  lessonId: string
  email: string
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
    <div className="player-shell">
      <div className="player-frame">
        {url !== '' && (
          <iframe
            src={url}
            title="Video de la lección"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          />
        )}
        {email !== '' && <span className="player-watermark" aria-hidden="true">{email}</span>}
      </div>
      {loading && <p className="muted">Cargando video</p>}
      {error !== '' && (
        <div role="alert">
          <p className="error-text">{error}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
        </div>
      )}
    </div>
  )
}
