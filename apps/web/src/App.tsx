import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { errorMessage, getBrand, getSession, signOut, type User } from './api'
import { BrandContext, applyBrand, emptyBrand, type Brand } from './brand'
import Layout from './components/Layout'
import Admin from './pages/Admin'
import Catalog from './pages/Catalog'
import Certificate from './pages/Certificate'
import CoursePage from './pages/Course'
import Login from './pages/Login'
import QuizPage from './pages/Quiz'

type Route =
  | { page: 'login' }
  | { page: 'catalog' }
  | { page: 'course', courseId: string }
  | { page: 'lesson', courseId: string, lessonId: string }
  | { page: 'quiz', courseId: string, lessonId: string }
  | { page: 'certificate', courseId: string }
  | { page: 'admin' }
  | { page: 'not-found' }

const routeTitles: Record<Route['page'], string> = {
  login: 'Ingresar',
  catalog: 'Catálogo de cursos',
  course: 'Curso',
  lesson: 'Lección',
  quiz: 'Cuestionario',
  certificate: 'Certificado',
  admin: 'Administración',
  'not-found': 'Página no encontrada'
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function parseRoute(hash: string): Route {
  const segments = hash.replace(/^#\/?/, '').split('/').filter((segment) => segment !== '')
  const [first, second, third, fourth, fifth] = segments
  if (first === undefined) return { page: 'catalog' }
  if (first === 'catalog') return { page: 'catalog' }
  if (first === 'login') return { page: 'login' }
  if (first === 'admin') return { page: 'admin' }
  if (first === 'courses' && second !== undefined) {
    const courseId = decodeSegment(second)
    if (third === 'lessons' && fourth !== undefined) {
      const lessonId = decodeSegment(fourth)
      if (fifth === 'quiz') return { page: 'quiz', courseId, lessonId }
      if (fifth === undefined) return { page: 'lesson', courseId, lessonId }
    }
    if (third === 'certificate' && fourth === undefined) return { page: 'certificate', courseId }
    if (third === undefined) return { page: 'course', courseId }
  }
  return { page: 'not-found' }
}

export default function App() {
  const [brand, setBrand] = useState<Brand>(emptyBrand)
  const [brandError, setBrandError] = useState('')
  const [brandReady, setBrandReady] = useState(false)
  const [brandAttempt, setBrandAttempt] = useState(0)
  const [user, setUser] = useState<User | null>(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [sessionError, setSessionError] = useState('')
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))

  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  useEffect(() => {
    let active = true
    setBrandReady(false)
    setBrandError('')
    getBrand()
      .then((value) => {
        if (!active) return
        applyBrand(value)
        setBrand(value)
      })
      .catch((cause: unknown) => {
        if (active) setBrandError(errorMessage(cause))
      })
      .finally(() => {
        if (active) setBrandReady(true)
      })
    return () => {
      active = false
    }
  }, [brandAttempt])

  useEffect(() => {
    let active = true
    setSessionReady(false)
    setSessionError('')
    getSession()
      .then((value) => {
        if (active) setUser(value)
      })
      .catch((cause: unknown) => {
        if (!active) return
        setUser(null)
        setSessionError(errorMessage(cause))
      })
      .finally(() => {
        if (active) setSessionReady(true)
      })
    return () => {
      active = false
    }
  }, [sessionAttempt])

  useEffect(() => {
    const title = routeTitles[route.page]
    document.title = brand.name === '' ? title : `${brand.name} · ${title}`
  }, [brand.name, route.page])

  useEffect(() => {
    if (sessionReady && user !== null && route.page === 'login') {
      window.location.hash = '#/catalog'
    }
  }, [sessionReady, user, route.page])

  const handleAuthenticated = useCallback((next: User) => {
    setUser(next)
    setSessionError('')
    const hash = window.location.hash
    if (hash === '' || hash === '#/' || hash === '#/login') {
      window.location.hash = '#/catalog'
    }
  }, [])

  async function handleSignOut() {
    await signOut().catch(() => undefined)
    setUser(null)
    window.location.hash = '#/login'
  }

  const isAdmin = user !== null && (user.role === 'admin' || user.role === 'owner')

  function renderPage(): ReactNode {
    if (!sessionReady || !brandReady) return <p>Cargando</p>
    if (user === null) {
      return (
        <Login
          onAuthenticated={handleAuthenticated}
          brandError={brandError}
          sessionError={sessionError}
          onRetry={() => {
            setSessionAttempt(sessionAttempt + 1)
            setBrandAttempt(brandAttempt + 1)
          }}
        />
      )
    }
    switch (route.page) {
      case 'catalog':
        return <Catalog />
      case 'course':
        return <CoursePage courseId={route.courseId} email={user.email} />
      case 'lesson':
        return <CoursePage courseId={route.courseId} lessonId={route.lessonId} email={user.email} />
      case 'quiz':
        return <QuizPage courseId={route.courseId} lessonId={route.lessonId} />
      case 'certificate':
        return <Certificate courseId={route.courseId} />
      case 'admin':
        return isAdmin ? <Admin /> : (
          <section>
            <h1>Administración</h1>
            <p>No tienes permiso para ver esta sección.</p>
            <p><a href="#/catalog">Volver al catálogo</a></p>
          </section>
        )
      case 'login':
        return <Catalog />
      default:
        return (
          <section>
            <h1>Página no encontrada</h1>
            <p>Revisa la dirección e intenta de nuevo.</p>
            <p><a href="#/catalog">Volver al catálogo</a></p>
          </section>
        )
    }
  }

  return (
    <BrandContext.Provider value={brand}>
      <Layout brand={brand} user={user} isAdmin={isAdmin} currentPage={route.page} onSignOut={handleSignOut}>
        {user !== null && brandError !== '' && <p role="alert">{brandError}</p>}
        {user !== null && sessionError !== '' && (
          <div role="alert">
            <p>{sessionError}</p>
            <button type="button" onClick={() => setSessionAttempt(sessionAttempt + 1)}>Reintentar</button>
          </div>
        )}
        {renderPage()}
      </Layout>
    </BrandContext.Provider>
  )
}
