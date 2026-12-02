import type { CSSProperties, ReactNode } from 'react'
import { isValidEmail, type User } from '../api'
import type { Brand } from '../brand'

type LayoutProps = {
  brand: Brand
  user: User | null
  isAdmin: boolean
  currentPage: string
  onSignOut: () => void
  children: ReactNode
}

const skipStyle: CSSProperties = {
  display: 'inline-block',
  padding: '0.5rem 1rem'
}

const headerStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.75rem 1.5rem',
  padding: '0.75rem 1rem',
  borderBottom: '1px solid GrayText'
}

const brandStyle: CSSProperties = {
  fontSize: '1.25rem',
  fontWeight: 700,
  color: 'inherit',
  textDecoration: 'none'
}

const navStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem 1rem'
}

const accountStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '0.5rem 1rem'
}

const mainStyle: CSSProperties = {
  boxSizing: 'border-box',
  display: 'grid',
  gap: '1.25rem',
  width: '100%',
  maxWidth: '60rem',
  margin: '0 auto',
  padding: '1rem'
}

const footerStyle: CSSProperties = {
  maxWidth: '60rem',
  margin: '0 auto',
  padding: '1rem',
  borderTop: '1px solid GrayText'
}

export default function Layout({ brand, user, isAdmin, currentPage, onSignOut, children }: LayoutProps) {
  const catalogPages = ['catalog', 'course', 'quiz', 'certificate']

  return (
    <div>
      <a href="#contenido" style={skipStyle}>Saltar al contenido</a>
      <header style={headerStyle}>
        <a href="#/catalog" style={brandStyle}>{brand.name === '' ? 'Cursos' : brand.name}</a>
        {user !== null && (
          <nav aria-label="Principal" style={navStyle}>
            <a href="#/catalog" aria-current={catalogPages.includes(currentPage) ? 'page' : undefined}>Catálogo</a>
            {isAdmin && <a href="#/admin" aria-current={currentPage === 'admin' ? 'page' : undefined}>Administración</a>}
          </nav>
        )}
        {user !== null && (
          <div style={accountStyle}>
            <span>{user.name !== '' ? user.name : user.email}</span>
            <button type="button" onClick={onSignOut}>Salir</button>
          </div>
        )}
      </header>
      <main id="contenido" tabIndex={-1} style={mainStyle}>{children}</main>
      {isValidEmail(brand.supportEmail) && (
        <footer style={footerStyle}>
          <p>¿Necesitas ayuda? <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a></p>
        </footer>
      )}
    </div>
  )
}
