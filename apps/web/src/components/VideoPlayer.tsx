type VideoPlayerProps = {
  email: string
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M8 5.5v13l11-6.5z" />
    </svg>
  )
}

export default function VideoPlayer({ email }: VideoPlayerProps) {
  return (
    <div className="player-shell">
      <div className="player-frame">
        <div className="player-placeholder">
          <span className="player-placeholder-icon" aria-hidden="true"><PlayIcon /></span>
          <p className="player-placeholder-title">Aquí va el video de la lección</p>
          <p className="player-placeholder-note">El video se mostrará aquí cuando se conecte Bunny Stream.</p>
        </div>
        {email !== '' && <span className="player-watermark" aria-hidden="true">{email}</span>}
      </div>
    </div>
  )
}
