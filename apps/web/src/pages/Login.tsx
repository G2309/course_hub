import { useState, type FormEvent } from 'react'
import { ApiError, errorMessage, isValidEmail, safeImageUrl, signIn, signUp, type User } from '../api'
import { useBrand } from '../brand'

type Mode = 'sign-in' | 'sign-up'

const BUBBLE_CLASSES = ['auth-bubble-one', 'auth-bubble-two', 'auth-bubble-three', 'auth-bubble-four', 'auth-bubble-five']

const BUBBLE_ZONES = [
  [8, 24, 6, 24],
  [6, 22, 54, 78],
  [34, 48, 10, 26],
  [44, 60, 46, 76],
  [62, 78, 28, 58],
] as const

function randomPercent(min: number, max: number): string {
  return `${Math.round(min + Math.random() * (max - min))}%`
}

function randomBubblePositions() {
  return BUBBLE_ZONES.map(([topMin, topMax, leftMin, leftMax]) => ({
    top: randomPercent(topMin, topMax),
    left: randomPercent(leftMin, leftMax),
  }))
}

type LoginProps = {
  onAuthenticated: (user: User) => void
  brandError?: string
  sessionError?: string
  onRetry?: () => void
}

export default function Login({ onAuthenticated, brandError, sessionError, onRetry }: LoginProps) {
  const brand = useBrand()
  const [bubblePositions] = useState(() => randomBubblePositions())
  const [mode, setMode] = useState<Mode>('sign-in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  function switchMode(next: Mode) {
    setMode(next)
    setError('')
  }

  function validationMessage(): string {
    if (!isValidEmail(email)) return 'Escribe un correo válido'
    if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres'
    if (mode === 'sign-up' && name.trim().length < 3) return 'Escribe tu nombre completo'
    return ''
  }

  function authMessage(cause: unknown): string {
    if (cause instanceof ApiError && cause.status === 401) return 'Correo o contraseña incorrectos'
    if (cause instanceof ApiError && (cause.status === 409 || cause.status === 422)) {
      return 'No pudimos crear la cuenta, revisa los datos o usa otro correo'
    }
    return errorMessage(cause)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const problem = validationMessage()
    if (problem !== '') {
      setError(problem)
      return
    }
    setPending(true)
    setError('')
    try {
      const user = mode === 'sign-in'
        ? await signIn(email.trim(), password)
        : await signUp(name.trim(), email.trim(), password)
      onAuthenticated(user)
    } catch (cause) {
      setError(authMessage(cause))
    } finally {
      setPending(false)
    }
  }

  const heading = brand.name === '' ? 'Ingresa a tu cuenta' : `Ingresa a ${brand.name}`
  const brandName = brand.name === '' ? 'Cursos' : brand.name
  const logoSrc = safeImageUrl(brand.logoUrl) || '/vitaris-mark.jpg'
  const notices = [...new Set([brandError ?? '', sessionError ?? ''].filter((message) => message !== ''))]

  return (
    <section className="auth-shell">
      <aside className="auth-brand">
        <div className="auth-brand-head">
          <img className="auth-logo" src={logoSrc} alt="" width={48} height={48} />
          <p className="auth-brand-name">{brandName}</p>
        </div>
        <div className="auth-bubbles" aria-hidden="true">
          {BUBBLE_CLASSES.map((className, index) => (
            <span
              key={className}
              className={`auth-bubble ${className}`}
              style={bubblePositions[index]}
            />
          ))}
        </div>
      </aside>
      <div className="auth-panel">
        <div className="auth-card">
          <div className="auth-intro">
            <p className="auth-eyebrow">Bienvenido</p>
            <h1>{heading}</h1>
            <p className="auth-subtitle">Continúa tus cursos, retoma lecciones y descarga tus certificados.</p>
          </div>
          {notices.length > 0 && (
            <div className="auth-notice" role="alert">
              {notices.map((message) => (
                <p className="error-text" key={message}>{message}</p>
              ))}
              {onRetry !== undefined && (
                <button type="button" className="btn btn-secondary" onClick={onRetry}>Reintentar</button>
              )}
            </div>
          )}
          <div role="group" aria-label="Modo de acceso" className="tabs">
            <button
              type="button"
              className={mode === 'sign-in' ? 'tab tab-active' : 'tab'}
              aria-pressed={mode === 'sign-in'}
              onClick={() => switchMode('sign-in')}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              className={mode === 'sign-up' ? 'tab tab-active' : 'tab'}
              aria-pressed={mode === 'sign-up'}
              onClick={() => switchMode('sign-up')}
            >
              Crear cuenta
            </button>
          </div>
          <form noValidate onSubmit={handleSubmit}>
            {mode === 'sign-up' && (
              <div className="field">
                <label htmlFor="login-name">Nombre completo</label>
                <input
                  id="login-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="login-email">Correo electrónico</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={error !== '' && !isValidEmail(email)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Contraseña</label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-describedby="login-password-help"
                required
              />
              <small id="login-password-help">Usa al menos 8 caracteres</small>
            </div>
            {error !== '' && <p className="error-text" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? 'Enviando' : mode === 'sign-in' ? 'Entrar' : 'Crear cuenta'}
            </button>
          </form>
          {isValidEmail(brand.supportEmail) && (
            <p className="auth-support">
              ¿Necesitas ayuda? <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
