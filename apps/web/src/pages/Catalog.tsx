import { useEffect, useState } from 'react'
import { errorMessage, listCourses, type Course } from '../api'
import { useBrand } from '../brand'

function formatPrice(priceCents: number, currency: string): string {
  if (priceCents === 0) return 'Gratis'
  try {
    return new Intl.NumberFormat('es', { style: 'currency', currency }).format(priceCents / 100)
  } catch {
    return `${priceCents / 100} ${currency}`
  }
}

export default function Catalog() {
  const brand = useBrand()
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
      <h1>{brand.name === '' ? 'Catálogo de cursos' : `Cursos de ${brand.name}`}</h1>
      <p>Elige un curso para ver su contenido.</p>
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
          {courses.map((course) => (
            <li key={course.id}>
              <article className="card">
                <h2>
                  <a href={`#/courses/${encodeURIComponent(course.id)}`}>{course.title}</a>
                </h2>
                {course.description !== '' && <p className="muted">{course.description}</p>}
                <p>{formatPrice(course.priceCents, course.currency)}</p>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
