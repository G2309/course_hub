import { useEffect, useState, type FormEvent } from 'react'
import { errorMessage, getQuiz, submitQuiz, type Quiz as QuizData, type QuizResult } from '../api'

type QuizPageProps = {
  courseId: string
  lessonId: string
}

export default function QuizPage({ courseId, lessonId }: QuizPageProps) {
  const [quiz, setQuiz] = useState<QuizData | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<QuizResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setQuiz(null)
    setAnswers({})
    setResult(null)
    getQuiz(lessonId)
      .then((value) => {
        if (active) setQuiz(value)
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

  function handleAnswer(questionId: string, optionId: string) {
    setAnswers((current) => ({ ...current, [questionId]: optionId }))
  }

  function restart() {
    setAnswers({})
    setResult(null)
    setError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (quiz === null) return
    if (quiz.questions.some((question) => answers[question.id] === undefined)) {
      setError('Responde todas las preguntas antes de enviar')
      return
    }
    setPending(true)
    setError('')
    try {
      setResult(await submitQuiz(lessonId, answers))
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  if (loading) return <p className="muted">Cargando cuestionario</p>

  if (error !== '' && quiz === null) {
    return (
      <section>
        <h1>Cuestionario</h1>
        <div role="alert">
          <p className="error-text">{error}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
        </div>
        <p><a href={`#/courses/${encodeURIComponent(courseId)}`}>Volver al curso</a></p>
      </section>
    )
  }

  const lessonLink = `#/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`

  if (quiz === null || quiz.questions.length === 0) {
    return (
      <section>
        <h1>Cuestionario</h1>
        <p>Esta lección todavía no tiene preguntas.</p>
        <p><a href={lessonLink}>Volver a la lección</a></p>
      </section>
    )
  }

  return (
    <section>
      <p><a href={lessonLink}>Volver a la lección</a></p>
      <h1>Cuestionario</h1>
      {result === null ? (
        <form noValidate onSubmit={handleSubmit}>
          {quiz.questions.map((question, questionIndex) => (
            <fieldset key={question.id}>
              <legend>{question.prompt}</legend>
              {question.options.map((option, optionIndex) => {
                const inputId = `pregunta-${questionIndex}-opcion-${optionIndex}`
                return (
                  <div key={option.id} className="option">
                    <input
                      id={inputId}
                      type="radio"
                      name={`pregunta-${questionIndex}`}
                      value={option.id}
                      checked={answers[question.id] === option.id}
                      onChange={() => handleAnswer(question.id, option.id)}
                      disabled={pending}
                    />
                    <label htmlFor={inputId}>{option.label}</label>
                  </div>
                )
              })}
            </fieldset>
          ))}
          {error !== '' && <p className="error-text" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? 'Enviando' : 'Enviar respuestas'}
          </button>
        </form>
      ) : result.passed ? (
        <section aria-live="polite" className="quiz-result">
          <h2 className="success-text">Aprobaste el cuestionario</h2>
          <p>Tu resultado fue {result.percent}% y tu progreso quedó guardado.</p>
          <p><a className="btn btn-primary" href={`#/courses/${encodeURIComponent(courseId)}`}>Volver al curso</a></p>
          <p><a href={lessonLink}>Volver a la lección</a></p>
          <button type="button" className="btn btn-secondary" onClick={restart}>Intentar de nuevo</button>
        </section>
      ) : (
        <section aria-live="polite" className="quiz-result">
          <h2 className="error-text">Todavía no apruebas</h2>
          <p>
            Tu resultado fue {result.percent}%. Necesitas al menos 80% para aprobar y avanzar a la siguiente lección.
          </p>
          <div className="hint-panel">
            <h3>Pistas para aprobar</h3>
            <p>
              Repasa estos puntos y vuelve a ver el video de la lección antes de intentarlo de nuevo.
            </p>
            {result.hints.length > 0 ? (
              <ul className="hint-list">
                {result.hints.map((hint, index) => <li key={index}>{hint}</li>)}
              </ul>
            ) : (
              <p>Revisa con calma el contenido del video y las opciones de cada pregunta.</p>
            )}
          </div>
          <p className="muted">No puedes avanzar mientras no apruebes este cuestionario.</p>
          <button type="button" className="btn btn-primary" onClick={restart}>Intentar de nuevo</button>
          <p><a href={lessonLink}>Volver a la lección</a></p>
        </section>
      )}
    </section>
  )
}
