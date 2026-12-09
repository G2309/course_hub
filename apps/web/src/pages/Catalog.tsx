import { useEffect, useState } from 'react'
import { errorMessage, listCourses, safeImageUrl, type Course } from '../api'

function formatPrice(priceCents: number, currency: string): string {
  if (priceCents === 0) return 'Gratis'
  try {
    return new Intl.NumberFormat('es-GT', { style: 'currency', currency }).format(priceCents / 100)
  } catch {
    return `${priceCents / 100} ${currency}`
  }
}

function CourseThumb({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  if (src === '' || failed) return <div className="card-thumb" aria-hidden="true" />
  return (
    <div className="card-thumb">
      <img src={src} alt="" width={640} height={360} loading="lazy" onError={() => setFailed(true)} />
    </div>
  )
}

export default function Catalog() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    listCourses()
      .then((items) => {
        if (active) setCourses(items)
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
  }, [attempt])

  return (
    <section>
      <h1>Cursos</h1>
      {loading && <p className="muted">Cargando cursos</p>}
      {error !== '' && (
        <div role="alert">
          <p className="error-text">{error}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
        </div>
      )}
      {!loading && error === '' && courses.length === 0 && <p>Todavía no hay cursos disponibles.</p>}
      {courses.length > 0 && (
        <ul className="card-grid">
          {courses.map((course) => {
            const thumbnail = safeImageUrl(course.thumbnailUrl ?? '')
            return (
              <li key={course.id}>
                <article className="card">
                  <CourseThumb src={thumbnail} />
                  <h2>
                    <a href={`#/courses/${encodeURIComponent(course.id)}`}>{course.title}</a>
                  </h2>
                  {course.description !== '' && (
                    <p className="card-description">
                      <span className="card-description-text">{course.description}</span>
                    </p>
                  )}
                  <p>{formatPrice(course.priceCents, course.currency)}</p>
                </article>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
