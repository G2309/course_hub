import type { Brand } from './brand'

export type User = {
  id: string
  email: string
  name: string
  role: string
}

export type Course = {
  id: string
  slug: string
  title: string
  description: string
  priceCents: number
  currency: string
  published: boolean
  createdAt: string
  thumbnailUrl?: string
}

export type Lesson = {
  id: string
  courseId: string
  title: string
  position: number
  bunnyVideoId: string
  durationSeconds: number
  createdAt: string
}

export type CourseLesson = {
  id: string
  title: string
  position: number
  durationSeconds: number
  hasQuiz: boolean
}

export type ProgressItem = {
  lessonId: string
  completed: boolean
  score: number
  updatedAt: string
}

export type QuestionOption = {
  id: string
  label: string
}

export type Question = {
  id: string
  prompt: string
  options: QuestionOption[]
  position: number
}

export type Quiz = {
  lessonId: string
  questions: Question[]
}

export type QuizResult = {
  percent: number
  passed: boolean
  hints: string[]
}

export type Playback = {
  url: string
}

export type CourseInput = {
  slug: string
  title: string
  description?: string
  priceCents?: number
  currency?: string
  published?: boolean
}

export type LessonInput = {
  courseId: string
  title: string
  position?: number
  bunnyVideoId?: string
  durationSeconds?: number
}

export type QuestionInput = {
  lessonId: string
  prompt: string
  options: QuestionOption[]
  correctOptionId: string
  position?: number
}

type RequestOptions = {
  method?: string
  body?: unknown
}

const statusMessages: Record<number, string> = {
  400: 'Revisa los datos enviados',
  401: 'Tu sesión expiró o las credenciales no son válidas',
  403: 'No tienes permiso para hacer esta acción',
  404: 'No encontramos lo que buscabas',
  409: 'Ese registro ya existe',
  422: 'Revisa los datos del formulario',
  429: 'Demasiados intentos, espera un momento',
  500: 'El servidor tuvo un problema'
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message !== '') return error.message
  return 'Ocurrió un error inesperado'
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

async function readError(response: Response): Promise<string> {
  const known = statusMessages[response.status]
  if (known !== undefined) return known
  const fallback = `No pudimos completar la solicitud (${response.status})`
  try {
    const record = asRecord(await response.json())
    return asString(record.message) || asString(record.error) || fallback
  } catch {
    return fallback
  }
}

export function apiUrl(path: string): string {
  const env = import.meta.env as Record<string, unknown>
  const raw = env.VITE_API_URL
  if (typeof raw !== 'string' || raw.trim() === '') return `/api${path}`
  try {
    const url = new URL(raw.trim())
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return `/api${path}`
    return `${url.origin}/api${path}`
  } catch {
    return `/api${path}`
  }
}

async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    })
  } catch {
    throw new ApiError('No pudimos conectar con el servidor', 0)
  }
  if (!response.ok) throw new ApiError(await readError(response), response.status)
  if (response.status === 204) return null
  const text = await response.text()
  if (text === '') return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new ApiError('El servidor devolvió una respuesta inválida', 502)
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asId(value: unknown): string {
  if (typeof value === 'number') return String(value)
  return asString(value)
}

function asNumber(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function pickList(data: unknown, keys: string[]): unknown[] {
  if (Array.isArray(data)) return data
  const record = asRecord(data)
  for (const key of keys) {
    const value = record[key]
    if (Array.isArray(value)) return value
  }
  return []
}

function safeUrl(value: string): string {
  let url: URL
  try {
    url = new URL(value, window.location.origin)
  } catch {
    throw new ApiError('La URL del video no es válida', 502)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new ApiError('La URL del video no es válida', 502)
  }
  return url.toString()
}

export function safeImageUrl(value: string): string {
  const trimmed = value.trim()
  if (trimmed === '') return ''
  if (/[\\\t\n\r\0]/.test(trimmed)) return ''
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    if (url.username !== '' || url.password !== '') return ''
    return url.toString()
  } catch {
    return ''
  }
}

function normalizeUser(value: unknown): User | null {
  const source = asRecord(asRecord(value).user ?? value)
  const email = asString(source.email).trim()
  if (email === '') return null
  return {
    id: asId(source.id ?? source.userId),
    email,
    name: asString(source.name).trim(),
    role: asString(source.role).trim().toLowerCase()
  }
}

function requireUser(data: unknown): User {
  const user = normalizeUser(data)
  if (user === null) throw new ApiError('No pudimos leer tu sesión', 502)
  return user
}

function normalizeCourse(value: unknown): Course | null {
  const record = asRecord(value)
  const id = asId(record.id)
  if (id === '') return null
  return {
    id,
    slug: asString(record.slug),
    title: asString(record.title, 'Curso sin título'),
    description: asString(record.description),
    priceCents: Math.round(asNumber(record.priceCents)),
    currency: asString(record.currency, 'USD'),
    published: record.published === true,
    createdAt: asString(record.createdAt),
    thumbnailUrl: asString(record.thumbnailUrl)
  }
}

function normalizeLesson(value: unknown): Lesson | null {
  const record = asRecord(value)
  const id = asId(record.id)
  if (id === '') return null
  return {
    id,
    courseId: asId(record.courseId),
    title: asString(record.title, 'Lección'),
    position: Math.round(asNumber(record.position)),
    bunnyVideoId: asString(record.bunnyVideoId),
    durationSeconds: Math.round(asNumber(record.durationSeconds)),
    createdAt: asString(record.createdAt)
  }
}

function normalizeCourseLesson(value: unknown): CourseLesson | null {
  const record = asRecord(value)
  const id = asId(record.id)
  if (id === '') return null
  return {
    id,
    title: asString(record.title, 'Lección'),
    position: Math.round(asNumber(record.position)),
    durationSeconds: Math.round(asNumber(record.durationSeconds)),
    hasQuiz: record.hasQuiz === true
  }
}

function normalizeProgressItem(value: unknown): ProgressItem | null {
  const record = asRecord(value)
  const lessonId = asId(record.lessonId)
  if (lessonId === '') return null
  return {
    lessonId,
    completed: record.completed === true,
    score: Math.round(asNumber(record.score)),
    updatedAt: asString(record.updatedAt)
  }
}

function normalizeOption(value: unknown): QuestionOption | null {
  const record = asRecord(value)
  const id = asId(record.id)
  const label = asString(record.label).trim()
  if (id === '' || label === '') return null
  return { id, label }
}

function normalizeQuestion(value: unknown): Question | null {
  const record = asRecord(value)
  const id = asId(record.id)
  const prompt = asString(record.prompt).trim()
  const options = asArray(record.options)
    .map(normalizeOption)
    .filter((option): option is QuestionOption => option !== null)
  if (id === '' || prompt === '') return null
  return {
    id,
    prompt,
    options,
    position: Math.round(asNumber(record.position))
  }
}

function filenameFrom(header: string | null): string | null {
  if (header === null) return null
  const match = /filename="?([^";]+)"?/.exec(header)
  if (match === null) return null
  const name = match[1].replace(/[\\/]/g, '').trim()
  return name === '' ? null : name
}

export async function getBrand(): Promise<Brand> {
  const source = asRecord(await request('/brand'))
  return {
    name: asString(source.name),
    tagline: asString(source.tagline),
    logoUrl: asString(source.logoUrl),
    supportEmail: asString(source.supportEmail),
    certificateTitle: asString(source.certificateTitle),
    certificateIssuer: asString(source.certificateIssuer),
    primaryColor: asString(source.primaryColor),
    secondaryColor: asString(source.secondaryColor),
    accentColor: asString(source.accentColor)
  }
}

export async function getSession(): Promise<User | null> {
  try {
    return normalizeUser(await request('/auth/get-session'))
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null
    throw error
  }
}

export async function signIn(email: string, password: string): Promise<User> {
  const data = await request('/auth/sign-in/email', {
    method: 'POST',
    body: { email, password }
  })
  return requireUser(data)
}

export async function signUp(name: string, email: string, password: string): Promise<User> {
  const data = await request('/auth/sign-up/email', {
    method: 'POST',
    body: { name, email, password }
  })
  return requireUser(data)
}

export async function signOut(): Promise<void> {
  await request('/auth/sign-out', { method: 'POST', body: {} })
}

export async function listCourses(): Promise<Course[]> {
  const data = await request('/courses')
  return pickList(data, ['courses'])
    .map(normalizeCourse)
    .filter((course): course is Course => course !== null)
}

export async function getCourse(courseId: string): Promise<Course> {
  const courses = await listCourses()
  const course = courses.find((item) => item.id === courseId)
  if (course === undefined) throw new ApiError('No encontramos el curso', 404)
  return course
}

export async function getCourseLessons(courseId: string): Promise<CourseLesson[]> {
  const data = await request(`/courses/${encodeURIComponent(courseId)}/lessons`)
  return pickList(data, ['lessons'])
    .map(normalizeCourseLesson)
    .filter((lesson): lesson is CourseLesson => lesson !== null)
}

export async function getProgress(): Promise<ProgressItem[]> {
  const data = await request('/progress')
  return pickList(data, ['items'])
    .map(normalizeProgressItem)
    .filter((item): item is ProgressItem => item !== null)
}

export async function getPlayback(lessonId: string): Promise<Playback> {
  const record = asRecord(await request(`/lessons/${encodeURIComponent(lessonId)}/video`))
  const src = asString(record.src).trim()
  if (src === '') throw new ApiError('El video no está disponible', 404)
  return { url: safeUrl(src) }
}

export async function completeLesson(lessonId: string): Promise<void> {
  await request(`/lessons/${encodeURIComponent(lessonId)}/complete`, { method: 'POST', body: {} })
}

export async function getQuiz(lessonId: string): Promise<Quiz> {
  const record = asRecord(await request(`/quizzes/${encodeURIComponent(lessonId)}`))
  return {
    lessonId: asId(record.lessonId) || lessonId,
    questions: asArray(record.questions)
      .map(normalizeQuestion)
      .filter((question): question is Question => question !== null)
  }
}

export async function submitQuiz(lessonId: string, answers: Record<string, string>): Promise<QuizResult> {
  const data = await request(`/quizzes/${encodeURIComponent(lessonId)}/submit`, {
    method: 'POST',
    body: {
      answers: Object.entries(answers).map(([questionId, optionId]) => ({ questionId, optionId }))
    }
  })
  const record = asRecord(data)
  return {
    percent: Math.round(asNumber(record.percent)),
    passed: record.passed === true,
    hints: asArray(record.hints)
      .map((hint) => asString(hint).trim())
      .filter((hint) => hint !== '')
  }
}

export async function downloadCertificate(courseId: string): Promise<void> {
  let response: Response
  try {
    response = await fetch(apiUrl(`/certificates/${encodeURIComponent(courseId)}`), {
      credentials: 'include'
    })
  } catch {
    throw new ApiError('No pudimos conectar con el servidor', 0)
  }
  if (!response.ok) throw new ApiError(await readError(response), response.status)
  const blob = await response.blob()
  const filename = filenameFrom(response.headers.get('Content-Disposition')) ?? `certificado-${courseId}.pdf`
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function createCourse(input: CourseInput): Promise<Course> {
  const course = normalizeCourse(await request('/admin/courses', { method: 'POST', body: input }))
  if (course === null) throw new ApiError('No pudimos leer el curso creado', 502)
  return course
}

export async function createLesson(input: LessonInput): Promise<Lesson> {
  const lesson = normalizeLesson(await request('/admin/lessons', { method: 'POST', body: input }))
  if (lesson === null) throw new ApiError('No pudimos leer la lección creada', 502)
  return lesson
}

export async function createQuestion(input: QuestionInput): Promise<Question> {
  const question = normalizeQuestion(await request('/admin/questions', { method: 'POST', body: input }))
  if (question === null) throw new ApiError('No pudimos leer la pregunta creada', 502)
  return question
}

export async function createEnrollment(userId: string, courseId: string): Promise<void> {
  await request('/admin/enrollments', { method: 'POST', body: { userId, courseId } })
}

export async function createCompanyEnrollment(
  companyId: string,
  input: { email: string, name: string, password: string, courseId: string }
): Promise<void> {
  await request(`/admin/companies/${encodeURIComponent(companyId)}/enroll`, { method: 'POST', body: input })
}
