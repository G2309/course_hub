import { useEffect, useState } from 'react'
import { errorMessage, getCourse, type Course } from '../api'
import VideoPlayer from '../components/VideoPlayer'

type CoursePageProps = {
  courseId: string
  lessonId?: string
  email: string
}

export default function CoursePage({ courseId, lessonId, email }: CoursePageProps) {
  const [course, setCourse] = useState<Course | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setCourse(null)
    getCourse(courseId)
      .then((value) => {
        if (active) setCourse(value)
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
  }, [courseId, attempt])

  if (loading) return <p className="muted">Cargando curso</p>

  if (error !== '' || course === null) {
    return (
      <section>
        <h1>Curso</h1>
        {error !== '' ? (
          <div role="alert">
            <p className="error-text">{error}</p>
            <button type="button" className="btn btn-secondary" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
          </div>
        ) : (
          <p>No encontramos este curso.</p>
        )}
        <p><a href="#/catalog">Volver al catálogo</a></p>
      </section>
    )
  }

  return (
    <section>
      <p className="muted"><a href="#/catalog">Catálogo</a></p>
      <h1>{course.title}</h1>
      {course.description !== '' && <p className="muted">{course.description}</p>}
      {lessonId !== undefined && (
        <section aria-labelledby="lesson-title">
          <h2 id="lesson-title">Lección</h2>
          <VideoPlayer lessonId={lessonId} email={email} />
          <p>
            <a
              className="btn btn-secondary"
              href={`#/courses/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(lessonId)}/quiz`}
            >
              Ir al cuestionario
            </a>
          </p>
        </section>
      )}
      <p>
        <a className="btn btn-primary" href={`#/courses/${encodeURIComponent(course.id)}/certificate`}>
          Certificado del curso
        </a>
      </p>
    </section>
  )
}
