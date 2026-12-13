import { useEffect, useState } from 'react'
import {
  ApiError,
  completeLesson,
  errorMessage,
  getCourse,
  getCourseLessons,
  getLessonBlocks,
  getProgress,
  type Course,
  type CourseLesson,
  type ProgressItem
} from '../api'
import { type LessonBlock } from '../courseContent'
import LessonBlocks from '../components/LessonBlocks'
import VideoPlayer from '../components/VideoPlayer'
import { coursePercent, formatDuration, lessonStates, type LessonState } from '../courseProgress'

type CoursePageProps = {
  courseId: string
  lessonId?: string
  email: string
}

type LessonsError = {
  message: string
  status: number
}

function lessonHref(courseId: string, lessonId: string): string {
  return `#/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`
}

function selectedLessonIndex(lessons: CourseLesson[], states: LessonState[], lessonId?: string): number {
  const routeIndex = lessonId === undefined ? -1 : lessons.findIndex((lesson) => lesson.id === lessonId)
  const nextIndex = states.findIndex((state) => state.active)
  return routeIndex >= 0 && !states[routeIndex].locked
    ? routeIndex
    : nextIndex >= 0
      ? nextIndex
      : lessons.length - 1
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true" focusable="false">
      <path d="M3 8.5 6 11.5 13 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true" focusable="false">
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 7V5.5a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M5 3.5v9l7-4.5z" />
    </svg>
  )
}

function ProgressNotice({ message, onRetry }: { message: string, onRetry: () => void }) {
  if (message === '') return null
  return (
    <div role="alert">
      <p className="error-text">{message}</p>
      <button type="button" className="btn btn-secondary" onClick={onRetry}>Reintentar</button>
    </div>
  )
}

export default function CoursePage({ courseId, lessonId, email }: CoursePageProps) {
  const [course, setCourse] = useState<Course | null>(null)
  const [lessons, setLessons] = useState<CourseLesson[]>([])
  const [progress, setProgress] = useState<ProgressItem[]>([])
  const [courseError, setCourseError] = useState('')
  const [lessonsError, setLessonsError] = useState<LessonsError | null>(null)
  const [progressError, setProgressError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [completing, setCompleting] = useState(false)
  const [completeError, setCompleteError] = useState('')
  const [blocks, setBlocks] = useState<LessonBlock[]>([])
  const [blocksError, setBlocksError] = useState('')

  useEffect(() => {
    let active = true
    const lesson = lessons[selectedLessonIndex(lessons, lessonStates(lessons, progress), lessonId)]
    if (lesson === undefined) {
      setBlocks([])
      return
    }
    getLessonBlocks(lesson.id)
      .then((value) => {
        if (active) {
          setBlocks(value)
          setBlocksError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setBlocks([])
          setBlocksError(errorMessage(cause))
        }
      })
    return () => {
      active = false
    }
  }, [lessons, progress, lessonId, attempt])

  useEffect(() => {
    let active = true
    setLoading(true)
    setCourseError('')
    setLessonsError(null)
    setProgressError('')
    Promise.allSettled([getCourse(courseId), getCourseLessons(courseId), getProgress()])
      .then(([courseResult, lessonsResult, progressResult]) => {
        if (!active) return
        if (courseResult.status === 'fulfilled') {
          setCourse(courseResult.value)
        } else {
          setCourse(null)
          setCourseError(errorMessage(courseResult.reason))
        }
        if (lessonsResult.status === 'fulfilled') {
          setLessons(lessonsResult.value)
        } else {
          setLessons([])
          setLessonsError({
            message: errorMessage(lessonsResult.reason),
            status: lessonsResult.reason instanceof ApiError ? lessonsResult.reason.status : 0
          })
        }
        if (progressResult.status === 'fulfilled') {
          setProgress(progressResult.value)
        } else {
          setProgress([])
          setProgressError(errorMessage(progressResult.reason))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [courseId, attempt])

  const retry = () => setAttempt(attempt + 1)

  if (loading) return <p className="muted">Cargando curso</p>

  if (courseError !== '' || course === null) {
    return (
      <section>
        <h1>Curso</h1>
        {courseError !== '' ? (
          <div role="alert">
            <p className="error-text">{courseError}</p>
            <button type="button" className="btn btn-secondary" onClick={retry}>Reintentar</button>
          </div>
        ) : (
          <p>No encontramos este curso.</p>
        )}
        <p><a href="#/catalog">Volver al catálogo</a></p>
      </section>
    )
  }

  const courseHead = (
    <header className="course-head">
      <p className="muted"><a href="#/catalog">Catálogo</a></p>
      <h1>{course.title}</h1>
      {course.description !== '' && <p className="muted">{course.description}</p>}
    </header>
  )

  if (lessonsError !== null) {
    return (
      <section>
        {courseHead}
        <div role="alert" className="course-notice">
          <p className="error-text">
            {lessonsError.status === 403
              ? 'Necesitas una inscripción activa en este curso para ver sus lecciones.'
              : lessonsError.message}
          </p>
          {lessonsError.status !== 403 && (
            <button type="button" className="btn btn-secondary" onClick={retry}>Reintentar</button>
          )}
          <p><a href="#/catalog">Volver al catálogo</a></p>
        </div>
        <ProgressNotice message={progressError} onRetry={retry} />
      </section>
    )
  }

  if (lessons.length === 0) {
    return (
      <section>
        {courseHead}
        <p>Este curso todavía no tiene lecciones.</p>
        <ProgressNotice message={progressError} onRetry={retry} />
      </section>
    )
  }

  const states = lessonStates(lessons, progress)
  const selectedIndex = selectedLessonIndex(lessons, states, lessonId)
  const selected = lessons[selectedIndex]
  const selectedState = states[selectedIndex]
  const selectedDuration = formatDuration(selected.durationSeconds)
  const completedCount = states.filter((state) => state.completed).length
  const percent = coursePercent(states)
  const allCompleted = completedCount === lessons.length

  async function handleComplete() {
    setCompleting(true)
    setCompleteError('')
    try {
      await completeLesson(selected.id)
      retry()
    } catch (cause) {
      setCompleteError(errorMessage(cause))
    } finally {
      setCompleting(false)
    }
  }

  return (
    <section>
      {courseHead}
      <div className="course-split">
        <nav className="drawer course-drawer" aria-label="Contenido del curso">
          <p className="drawer-title">Contenido</p>
          <p className="drawer-meta muted">{completedCount} de {lessons.length} lecciones completadas</p>
          <ol className="syllabus">
            {lessons.map((lesson, index) => {
              const state = states[index]
              const isActive = index === selectedIndex
              const duration = formatDuration(lesson.durationSeconds)
              const itemClass = [
                'syllabus-item',
                isActive ? 'syllabus-item-active' : '',
                state.locked ? 'syllabus-item-locked' : ''
              ].filter((value) => value !== '').join(' ')
              const iconClass = ['syllabus-icon', state.completed ? 'syllabus-icon-complete' : '']
                .filter((value) => value !== '').join(' ')
              const content = (
                <>
                  <span className="syllabus-number" aria-hidden="true">{index + 1}</span>
                  <span className="syllabus-body">
                    <span className="syllabus-title">{lesson.title}</span>
                    {duration !== '' && <span className="syllabus-meta">{duration}</span>}
                    {state.locked && (
                      <span className="syllabus-lock-text">Completa la lección anterior para desbloquear</span>
                    )}
                  </span>
                  <span className={iconClass} aria-hidden="true">
                    {state.completed ? <CheckIcon /> : state.locked ? <LockIcon /> : isActive ? <PlayIcon /> : null}
                  </span>
                </>
              )
              return (
                <li key={lesson.id} className="syllabus-row">
                  {state.locked ? (
                    <div className={itemClass} inert aria-disabled="true">{content}</div>
                  ) : (
                    <a
                      className={itemClass}
                      href={lessonHref(courseId, lesson.id)}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      {content}
                    </a>
                  )}
                  {lesson.hasQuiz && (
                    <div
                      className={state.locked ? 'syllabus-quiz syllabus-quiz-locked' : 'syllabus-quiz'}
                      inert={state.locked}
                      aria-disabled={state.locked ? 'true' : undefined}
                    >
                      <span>Cuestionario</span>
                      <span className="syllabus-quiz-state">
                        {state.locked ? 'Bloqueado' : state.completed ? 'Aprobado' : 'Disponible'}
                      </span>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>
        <div className="course-stage">
          <VideoPlayer email={email} />
          <LessonBlocks blocks={blocks} />
          {blocksError !== '' && <p className="error-text" role="alert">{blocksError}</p>}
          <div className="lesson-head">
            <h2 id="lesson-title">{selected.title}</h2>
            {selectedDuration !== '' && <p className="muted lesson-meta">{selectedDuration}</p>}
          </div>
          {selected.hasQuiz && !selectedState.locked && (
            <p>
              <a className="btn btn-secondary" href={`${lessonHref(courseId, selected.id)}/quiz`}>
                Ir al cuestionario
              </a>
            </p>
          )}
          {selectedState.active && !selected.hasQuiz && !selectedState.completed && (
            <p>
              <button type="button" className="btn btn-primary" onClick={handleComplete} disabled={completing}>
                Marcar lección como completada
              </button>
            </p>
          )}
          {completeError !== '' && <p className="error-text" role="alert">{completeError}</p>}
          <div className="course-progress">
            <div className="course-progress-head">
              <span className="muted">Progreso del curso</span>
              <span className="course-progress-value">{percent}%</span>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-label="Progreso del curso"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <div
                className={allCompleted ? 'progress-fill progress-complete' : 'progress-fill'}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
          {allCompleted && (
            <p>
              <a className="btn btn-primary" href={`#/courses/${encodeURIComponent(courseId)}/certificate`}>
                Ver certificado del curso
              </a>
            </p>
          )}
          <ProgressNotice message={progressError} onRetry={retry} />
        </div>
      </div>
    </section>
  )
}
