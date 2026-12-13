import { useEffect, useState, type FormEvent } from 'react'
import {
  createCompanyEnrollment,
  createCourse,
  createEnrollment,
  createLesson,
  createLessonBlock,
  createQuestion,
  errorMessage,
  isValidEmail,
  listCourses,
  type Course,
  type Lesson
} from '../api'

type Tab = 'courses' | 'lessons' | 'questions' | 'content' | 'enrollments' | 'companies'

const tabs: Array<{ id: Tab, label: string }> = [
  { id: 'courses', label: 'Cursos' },
  { id: 'lessons', label: 'Lecciones' },
  { id: 'questions', label: 'Preguntas' },
  { id: 'content', label: 'Contenido' },
  { id: 'enrollments', label: 'Inscripciones' },
  { id: 'companies', label: 'Empresas' }
]

const slugPattern = /^[a-z0-9-]+$/
const uuidPattern = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
const videoIdPattern = /^[A-Za-z0-9-]*$/

function parseOptionalInteger(value: string): number | null {
  if (value.trim() === '') return null
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null
}

function CourseSelect(props: {
  id: string
  label: string
  value: string
  courses: Course[]
  onChange: (value: string) => void
}) {
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      <select id={props.id} value={props.value} onChange={(event) => props.onChange(event.target.value)} required>
        <option value="">Selecciona un curso</option>
        {props.courses.map((course) => (
          <option key={course.id} value={course.id}>{course.title}</option>
        ))}
      </select>
    </div>
  )
}

function CourseForm({ onSaved }: { onSaved: () => void }) {
  const [slug, setSlug] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priceCents, setPriceCents] = useState('0')
  const [certificatePriceCents, setCertificatePriceCents] = useState('0')
  const [currency, setCurrency] = useState('GTQ')
  const [published, setPublished] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!slugPattern.test(slug.trim())) {
      setError('El slug solo admite minúsculas, números y guiones')
      return
    }
    if (title.trim().length < 3) {
      setError('El título debe tener al menos 3 caracteres')
      return
    }
    const price = Number(priceCents)
    if (!Number.isInteger(price) || price < 0) {
      setError('El precio debe ser un entero en centavos, sin negativos')
      return
    }
    const certificatePrice = Number(certificatePriceCents)
    if (!Number.isInteger(certificatePrice) || certificatePrice < 0) {
      setError('El precio del certificado debe ser un entero en centavos, sin negativos')
      return
    }
    if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
      setError('La moneda debe tener tres letras, por ejemplo GTQ')
      return
    }
    setPending(true)
    setError('')
    setMessage('')
    try {
      await createCourse({
        slug: slug.trim(),
        title: title.trim(),
        description: description.trim(),
        priceCents: price,
        certificatePriceCents: certificatePrice,
        currency: currency.trim().toUpperCase(),
        published
      })
      setSlug('')
      setTitle('')
      setDescription('')
      setPriceCents('0')
      setCertificatePriceCents('0')
      setCurrency('GTQ')
      setPublished(false)
      setMessage('Curso creado')
      onSaved()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="form-grid">
      <div className="field">
        <label htmlFor="course-slug">Slug</label>
        <input
          id="course-slug"
          type="text"
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          aria-describedby="course-slug-help"
          required
        />
        <small id="course-slug-help">Minúsculas, números y guiones</small>
      </div>
      <div className="field">
        <label htmlFor="course-title">Título</label>
        <input id="course-title" type="text" value={title} onChange={(event) => setTitle(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="course-description">Descripción</label>
        <textarea
          id="course-description"
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="course-price">Precio en centavos</label>
        <input
          id="course-price"
          type="number"
          min={0}
          step={1}
          value={priceCents}
          onChange={(event) => setPriceCents(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="course-certificate-price">Precio del certificado en centavos</label>
        <input
          id="course-certificate-price"
          type="number"
          min={0}
          step={1}
          value={certificatePriceCents}
          onChange={(event) => setCertificatePriceCents(event.target.value)}
          aria-describedby="course-certificate-price-help"
        />
        <small id="course-certificate-price-help">0 para certificado gratis, 12500 para Q 125.00</small>
      </div>
      <div className="field">
        <label htmlFor="course-currency">Moneda</label>
        <input
          id="course-currency"
          type="text"
          maxLength={3}
          value={currency}
          onChange={(event) => setCurrency(event.target.value)}
          required
        />
      </div>
      <div className="check">
        <input
          id="course-published"
          type="checkbox"
          checked={published}
          onChange={(event) => setPublished(event.target.checked)}
        />
        <label htmlFor="course-published">Publicado</label>
      </div>
      {error !== '' && <p className="error-text" role="alert">{error}</p>}
      {message !== '' && <p className="success-text" role="status">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Guardando' : 'Crear curso'}</button>
    </form>
  )
}

function LessonForm(props: {
  courses: Course[]
  onSaved: () => void
  onCreated: (lesson: Lesson) => void
}) {
  const [courseId, setCourseId] = useState('')
  const [title, setTitle] = useState('')
  const [videoId, setVideoId] = useState('')
  const [position, setPosition] = useState('')
  const [duration, setDuration] = useState('')
  const [created, setCreated] = useState<Lesson | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (courseId === '') {
      setError('Selecciona un curso')
      return
    }
    if (title.trim().length < 3) {
      setError('El título debe tener al menos 3 caracteres')
      return
    }
    if (!videoIdPattern.test(videoId.trim())) {
      setError('El identificador del video solo admite letras, números y guiones')
      return
    }
    const order = parseOptionalInteger(position)
    if (position.trim() !== '' && order === null) {
      setError('La posición debe ser un entero sin negativos')
      return
    }
    const seconds = parseOptionalInteger(duration)
    if (duration.trim() !== '' && seconds === null) {
      setError('La duración debe ser un entero de segundos sin negativos')
      return
    }
    setPending(true)
    setError('')
    setMessage('')
    try {
      const lesson = await createLesson({
        courseId,
        title: title.trim(),
        ...(order === null ? {} : { position: order }),
        ...(videoId.trim() === '' ? {} : { bunnyVideoId: videoId.trim() }),
        ...(seconds === null ? {} : { durationSeconds: seconds })
      })
      setTitle('')
      setVideoId('')
      setPosition('')
      setDuration('')
      setCreated(lesson)
      setMessage('Lección creada')
      props.onCreated(lesson)
      props.onSaved()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  if (props.courses.length === 0) {
    return <p>Primero crea un curso para agregar lecciones.</p>
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="form-grid">
      <CourseSelect id="lesson-course" label="Curso" value={courseId} courses={props.courses} onChange={setCourseId} />
      <div className="field">
        <label htmlFor="lesson-title">Título</label>
        <input id="lesson-title" type="text" value={title} onChange={(event) => setTitle(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="lesson-video">Identificador del video en Bunny</label>
        <input id="lesson-video" type="text" value={videoId} onChange={(event) => setVideoId(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="lesson-position">Posición</label>
        <input
          id="lesson-position"
          type="number"
          min={0}
          step={1}
          value={position}
          onChange={(event) => setPosition(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="lesson-duration">Duración en segundos</label>
        <input
          id="lesson-duration"
          type="number"
          min={0}
          step={1}
          value={duration}
          onChange={(event) => setDuration(event.target.value)}
        />
      </div>
      {error !== '' && <p className="error-text" role="alert">{error}</p>}
      {message !== '' && <p className="success-text" role="status">{message}</p>}
      {created !== null && (
        <p>
          Identificador: <code>{created.id}</code>.{' '}
          <a href={`#/courses/${encodeURIComponent(created.courseId)}/lessons/${encodeURIComponent(created.id)}`}>
            Abrir lección
          </a>
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Guardando' : 'Crear lección'}</button>
    </form>
  )
}

function QuestionForm({ suggestedLessonId }: { suggestedLessonId: string }) {
  const [lessonId, setLessonId] = useState(suggestedLessonId)
  const [prompt, setPrompt] = useState('')
  const [labels, setLabels] = useState(['', '', '', ''])
  const [correctOptionId, setCorrectOptionId] = useState('a')
  const [position, setPosition] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  const optionIds = labels.map((_, index) => String.fromCharCode(97 + index))

  function updateLabel(index: number, value: string) {
    setLabels((current) => current.map((label, position) => (position === index ? value : label)))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!uuidPattern.test(lessonId.trim())) {
      setError('Escribe el identificador de la lección')
      return
    }
    if (prompt.trim().length < 5) {
      setError('El enunciado debe tener al menos 5 caracteres')
      return
    }
    if (labels.some((label) => label.trim() === '')) {
      setError('Completa las cuatro opciones')
      return
    }
    const order = parseOptionalInteger(position)
    if (position.trim() !== '' && order === null) {
      setError('La posición debe ser un entero sin negativos')
      return
    }
    setPending(true)
    setError('')
    setMessage('')
    try {
      await createQuestion({
        lessonId: lessonId.trim(),
        prompt: prompt.trim(),
        options: labels.map((label, index) => ({ id: optionIds[index], label: label.trim() })),
        correctOptionId,
        ...(order === null ? {} : { position: order })
      })
      setPrompt('')
      setLabels(['', '', '', ''])
      setCorrectOptionId('a')
      setPosition('')
      setMessage('Pregunta creada')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="form-grid">
      <div className="field">
        <label htmlFor="question-lesson">Identificador de la lección</label>
        <input
          id="question-lesson"
          type="text"
          value={lessonId}
          onChange={(event) => setLessonId(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="question-prompt">Enunciado</label>
        <textarea
          id="question-prompt"
          rows={2}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          required
        />
      </div>
      {labels.map((label, index) => (
        <div key={optionIds[index]} className="field">
          <label htmlFor={`question-option-${optionIds[index]}`}>Opción {index + 1}</label>
          <input
            id={`question-option-${optionIds[index]}`}
            type="text"
            value={label}
            onChange={(event) => updateLabel(index, event.target.value)}
            required
          />
        </div>
      ))}
      <fieldset>
        <legend>Respuesta correcta</legend>
        {labels.map((label, index) => (
          <div key={optionIds[index]} className="option">
            <input
              id={`question-correct-${optionIds[index]}`}
              type="radio"
              name="question-correct"
              checked={correctOptionId === optionIds[index]}
              onChange={() => setCorrectOptionId(optionIds[index])}
            />
            <label htmlFor={`question-correct-${optionIds[index]}`}>
              {label.trim() === '' ? `Opción ${index + 1}` : label}
            </label>
          </div>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor="question-position">Posición</label>
        <input
          id="question-position"
          type="number"
          min={0}
          step={1}
          value={position}
          onChange={(event) => setPosition(event.target.value)}
        />
      </div>
      {error !== '' && <p className="error-text" role="alert">{error}</p>}
      {message !== '' && <p className="success-text" role="status">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Guardando' : 'Crear pregunta'}</button>
    </form>
  )
}

function ContentForm() {
  const [lessonId, setLessonId] = useState('')
  const [kind, setKind] = useState<'text' | 'image' | 'interactive'>('text')
  const [position, setPosition] = useState('')
  const [payload, setPayload] = useState('{"text":""}')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!uuidPattern.test(lessonId.trim())) {
      setError('Escribe el identificador de la lección')
      return
    }
    const order = parseOptionalInteger(position)
    if (position.trim() !== '' && order === null) {
      setError('La posición debe ser un entero sin negativos')
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(payload)
    } catch {
      setError('El contenido debe ser JSON válido')
      return
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      setError('El contenido debe ser un objeto JSON')
      return
    }
    setPending(true)
    setError('')
    setMessage('')
    try {
      await createLessonBlock({
        lessonId: lessonId.trim(),
        kind,
        payload: parsed as Record<string, unknown>,
        ...(order === null ? {} : { position: order })
      })
      setMessage('Bloque creado')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="form-grid">
      <div className="field">
        <label htmlFor="content-lesson">Identificador de la lección</label>
        <input id="content-lesson" type="text" value={lessonId} onChange={(event) => setLessonId(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="content-kind">Tipo de contenido</label>
        <select id="content-kind" value={kind} onChange={(event) => setKind(event.target.value as 'text' | 'image' | 'interactive')}>
          <option value="text">Texto</option>
          <option value="image">Imagen</option>
          <option value="interactive">Contenido interactivo</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="content-payload">Contenido en JSON</label>
        <textarea id="content-payload" rows={4} value={payload} onChange={(event) => setPayload(event.target.value)} aria-describedby="content-payload-help" required />
        <small id="content-payload-help">Ejemplos: {"{"}"text":"Hola"{"}"}, {"{"}"src":"/vitaris-mark.jpg","alt":"Marca"{"}"}</small>
      </div>
      <div className="field">
        <label htmlFor="content-position">Posición</label>
        <input id="content-position" type="number" min={0} step={1} value={position} onChange={(event) => setPosition(event.target.value)} />
      </div>
      {error !== '' && <p className="error-text" role="alert">{error}</p>}
      {message !== '' && <p className="success-text" role="status">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Guardando' : 'Crear bloque'}</button>
    </form>
  )
}

function EnrollmentForm({ courses }: { courses: Course[] }) {
  const [userId, setUserId] = useState('')
  const [courseId, setCourseId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (userId.trim() === '') {
      setError('Escribe el identificador del usuario')
      return
    }
    if (courseId === '') {
      setError('Selecciona un curso')
      return
    }
    setPending(true)
    setError('')
    setMessage('')
    try {
      await createEnrollment(userId.trim(), courseId)
      setUserId('')
      setCourseId('')
      setMessage('Inscripción registrada')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  if (courses.length === 0) {
    return <p>Primero crea un curso para inscribir usuarios.</p>
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="form-grid">
      <div className="field">
        <label htmlFor="enrollment-user">Identificador del usuario</label>
        <input
          id="enrollment-user"
          type="text"
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
          required
        />
      </div>
      <CourseSelect id="enrollment-course" label="Curso" value={courseId} courses={courses} onChange={setCourseId} />
      {error !== '' && <p className="error-text" role="alert">{error}</p>}
      {message !== '' && <p className="success-text" role="status">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Guardando' : 'Inscribir usuario'}</button>
    </form>
  )
}

function CompanyForm({ courses }: { courses: Course[] }) {
  const [companyId, setCompanyId] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [courseId, setCourseId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!uuidPattern.test(companyId.trim())) {
      setError('Escribe el identificador de la empresa')
      return
    }
    if (name.trim().length < 3) {
      setError('Escribe el nombre completo')
      return
    }
    if (!isValidEmail(email)) {
      setError('Escribe un correo válido')
      return
    }
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres')
      return
    }
    if (courseId === '') {
      setError('Selecciona un curso')
      return
    }
    setPending(true)
    setError('')
    setMessage('')
    try {
      await createCompanyEnrollment(companyId.trim(), {
        name: name.trim(),
        email: email.trim(),
        password,
        courseId
      })
      setCompanyId('')
      setName('')
      setEmail('')
      setPassword('')
      setCourseId('')
      setMessage('Cuenta creada e inscripción activa')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setPending(false)
    }
  }

  if (courses.length === 0) {
    return <p>Primero crea un curso para inscribir empleados.</p>
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="form-grid">
      <div className="field">
        <label htmlFor="company-id">Identificador de la empresa</label>
        <input
          id="company-id"
          type="text"
          value={companyId}
          onChange={(event) => setCompanyId(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="company-name">Nombre completo</label>
        <input id="company-name" type="text" value={name} onChange={(event) => setName(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="company-email">Correo electrónico</label>
        <input
          id="company-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="company-password">Contraseña inicial</label>
        <input
          id="company-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby="company-password-help"
          required
        />
        <small id="company-password-help">Usa al menos 8 caracteres</small>
      </div>
      <CourseSelect id="company-course" label="Curso" value={courseId} courses={courses} onChange={setCourseId} />
      {error !== '' && <p className="error-text" role="alert">{error}</p>}
      {message !== '' && <p className="success-text" role="status">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Guardando' : 'Crear cuenta e inscribir'}</button>
    </form>
  )
}

export default function Admin() {
  const [tab, setTab] = useState<Tab>('courses')
  const [courses, setCourses] = useState<Course[]>([])
  const [coursesError, setCoursesError] = useState('')
  const [lastLesson, setLastLesson] = useState<Lesson | null>(null)

  useEffect(() => {
    let active = true
    listCourses()
      .then((items) => {
        if (active) setCourses(items)
      })
      .catch((cause: unknown) => {
        if (active) setCoursesError(errorMessage(cause))
      })
    return () => {
      active = false
    }
  }, [])

  function refreshCourses() {
    listCourses()
      .then((items) => {
        setCourses(items)
        setCoursesError('')
      })
      .catch((cause: unknown) => setCoursesError(errorMessage(cause)))
  }

  return (
    <section>
      <h1>Administración</h1>
      <p>Crea cursos, lecciones y preguntas, e inscribe usuarios y empresas.</p>
      {coursesError !== '' && <p className="error-text" role="alert">{coursesError}</p>}
      <div role="group" aria-label="Secciones de administración" className="tabs">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? 'tab tab-active' : 'tab'}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'courses' && (
        <section aria-labelledby="admin-courses">
          <h2 id="admin-courses">Nuevo curso</h2>
          <CourseForm onSaved={refreshCourses} />
        </section>
      )}
      {tab === 'lessons' && (
        <section aria-labelledby="admin-lessons">
          <h2 id="admin-lessons">Nueva lección</h2>
          <LessonForm courses={courses} onSaved={refreshCourses} onCreated={setLastLesson} />
        </section>
      )}
      {tab === 'questions' && (
        <section aria-labelledby="admin-questions">
          <h2 id="admin-questions">Nueva pregunta</h2>
          <QuestionForm key={lastLesson?.id ?? 'sin-leccion'} suggestedLessonId={lastLesson?.id ?? ''} />
        </section>
      )}
      {tab === 'content' && (
        <section aria-labelledby="admin-content">
          <h2 id="admin-content">Nuevo bloque de contenido</h2>
          <ContentForm />
        </section>
      )}
      {tab === 'enrollments' && (
        <section aria-labelledby="admin-enrollments">
          <h2 id="admin-enrollments">Inscribir usuario</h2>
          <EnrollmentForm courses={courses} />
        </section>
      )}
      {tab === 'companies' && (
        <section aria-labelledby="admin-companies">
          <h2 id="admin-companies">Inscribir empleado de una empresa</h2>
          <CompanyForm courses={courses} />
        </section>
      )}
    </section>
  )
}
