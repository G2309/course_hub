import { useEffect, useState, type FormEvent } from 'react'
import type { CSSProperties } from 'react'
import { errorMessage, getQuiz, submitQuiz, type Quiz as QuizData, type QuizResult } from '../api'

type QuizPageProps = {
  courseId: string
  lessonId: string
}

const fieldsetStyle: CSSProperties = {
  display: 'grid',
  gap: '0.4rem',
  margin: '0 0 1rem',
  padding: '0.75rem 1rem'
}

const optionStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem'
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

  if (loading) return <p>Cargando cuestionario</p>

  if (error !== '' && quiz === null) {
    return (
      <section>
        <h1>Cuestionario</h1>
        <div role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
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
            <fieldset key={question.id} style={fieldsetStyle}>
              <legend>{question.prompt}</legend>
              {question.options.map((option, optionIndex) => {
                const inputId = `pregunta-${questionIndex}-opcion-${optionIndex}`
                return (
                  <div key={option.id} style={optionStyle}>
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
          {error !== '' && <p role="alert">{error}</p>}
          <button type="submit" disabled={pending}>{pending ? 'Enviando' : 'Enviar respuestas'}</button>
        </form>
      ) : (
        <section aria-live="polite">
          <h2>{result.passed ? 'Aprobaste el cuestionario' : 'Todavía no apruebas'}</h2>
          <p>Resultado: {result.percent}%</p>
          {result.hints.length > 0 && (
            <>
              <h3>Pistas para mejorar</h3>
              <ul>
                {result.hints.map((hint, index) => <li key={index}>{hint}</li>)}
              </ul>
            </>
          )}
          {result.passed && (
            <p><a href={`#/courses/${encodeURIComponent(courseId)}/certificate`}>Ver certificado</a></p>
          )}
          <p><a href={lessonLink}>Volver a la lección</a></p>
          <button type="button" onClick={restart}>Intentar de nuevo</button>
        </section>
      )}
    </section>
  )
}
