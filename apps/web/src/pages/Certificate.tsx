import { useEffect, useState } from 'react'
import { downloadCertificate, errorMessage, getCourse, type Course } from '../api'
import { useBrand } from '../brand'

type CertificateProps = {
  courseId: string
}

export default function Certificate({ courseId }: CertificateProps) {
  const brand = useBrand()
  const [course, setCourse] = useState<Course | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let active = true
    getCourse(courseId)
      .then((value) => {
        if (active) setCourse(value)
      })
      .catch(() => {
        if (active) setCourse(null)
      })
    return () => {
      active = false
    }
  }, [courseId])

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

  const heading = course === null ? 'Certificado del curso' : `Certificado de ${course.title}`

  return (
    <section>
      <p><a href={`#/courses/${encodeURIComponent(courseId)}`}>Volver al curso</a></p>
      <h1>{heading}</h1>
      <p>Descarga tu certificado cuando hayas completado las actividades del curso.</p>
      {brand.name !== '' && <p>Emitido por {brand.name}</p>}
      <button type="button" onClick={handleDownload} disabled={pending}>
        {pending ? 'Preparando descarga' : 'Descargar certificado'}
      </button>
      {message !== '' && <p role="status">{message}</p>}
      {error !== '' && <p role="alert">{error}</p>}
    </section>
  )
}
