import { useEffect, useState, type FormEvent } from 'react'
import {
  downloadCertificate,
  errorMessage,
  getCertificateStatus,
  getCourse,
  startCertificateCheckout,
  updateProfileName,
  type CertificateState,
  type Course
} from '../api'
import { useBrand } from '../brand'

type CertificateProps = {
  courseId: string
}

function formatQuetzales(cents: number): string {
  return new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ' }).format(cents / 100)
}

const statusText: Record<CertificateState['status'], string> = {
  locked: 'Todavía no completaste el curso',
  free: 'Certificado incluido sin costo',
  'payment-required': 'Certificado disponible con pago',
  ready: 'Certificado listo para descargar'
}

export default function Certificate({ courseId }: CertificateProps) {
  const brand = useBrand()
  const [course, setCourse] = useState<Course | null>(null)
  const [status, setStatus] = useState<CertificateState | null>(null)
  const [name, setName] = useState('')
  const [reference, setReference] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let active = true
    Promise.allSettled([getCourse(courseId), getCertificateStatus(courseId)])
      .then(([courseResult, statusResult]) => {
        if (!active) return
        setCourse(courseResult.status === 'fulfilled' ? courseResult.value : null)
        if (statusResult.status === 'fulfilled') {
          setStatus(statusResult.value)
          setName(statusResult.value.displayName)
        } else {
          setStatus(null)
          setError(errorMessage(statusResult.reason))
        }
      })
    return () => {
      active = false
    }
  }, [courseId])

  async function handleNameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      const saved = await updateProfileName(name)
      setName(saved)
      setStatus((current) => current === null ? null : { ...current, displayName: saved })
      setMessage('Nombre actualizado')
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function handleDownload() {
    setPending(true)
    setError('')
    setMessage('')
    try {
      await downloadCertificate(courseId)
      setMessage('Descarga iniciada')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  async function handleCheckout() {
    setPending(true)
    setError('')
    setMessage('')
    try {
      const checkout = await startCertificateCheckout(courseId)
      setReference(checkout.reference)
      setMessage(`Pago iniciado por ${formatQuetzales(checkout.amountCents)}`)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  const heading = course === null ? 'Certificado del curso' : `Certificado de ${course.title}`
  const canDownload = status !== null && (status.status === 'free' || status.status === 'ready')

  return (
    <section>
      <p><a href={`#/courses/${encodeURIComponent(courseId)}`}>Volver al curso</a></p>
      <h1>{heading}</h1>
      <p className="muted">Descarga tu certificado cuando hayas completado las actividades del curso.</p>
      {brand.name !== '' && <p><span className="badge-gold">Emitido por {brand.name}</span></p>}
      {status !== null && <p role="status">{statusText[status.status]}</p>}
      {status !== null && status.status === 'payment-required' && (
        <div className="certificate-payment">
          <p>El curso es gratis y el certificado cuesta {formatQuetzales(status.amountCents)}.</p>
          <button type="button" className="btn btn-secondary" onClick={handleCheckout} disabled={pending}>
            Pagar certificado
          </button>
          {reference !== '' && <p className="muted">Referencia de pago: {reference}</p>}
        </div>
      )}
      <form noValidate onSubmit={handleNameSubmit} className="form-grid">
        <div className="field">
          <label htmlFor="certificate-name">Nombre en el certificado</label>
          <input
            id="certificate-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
          />
        </div>
        <button type="submit" className="btn btn-secondary">Guardar nombre</button>
      </form>
      <button type="button" className="btn btn-primary" onClick={handleDownload} disabled={pending || !canDownload}>
        {pending ? 'Preparando descarga' : 'Descargar certificado'}
      </button>
      {message !== '' && <p className="success-text" role="status">{message}</p>}
      {error !== '' && <p className="error-text" role="alert">{error}</p>}
    </section>
  )
}
