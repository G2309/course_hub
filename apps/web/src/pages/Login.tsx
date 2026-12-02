import { useState, type FormEvent } from 'react'
import { ApiError, errorMessage, isValidEmail, signIn, signUp, type User } from '../api'
import { useBrand } from '../brand'

type Mode = 'sign-in' | 'sign-up'

type LoginProps = {
  onAuthenticated: (user: User) => void
}

export default function Login({ onAuthenticated }: LoginProps) {
  const brand = useBrand()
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

  return (
    <section className="form-grid">
      <h1>{heading}</h1>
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
    </section>
  )
}
