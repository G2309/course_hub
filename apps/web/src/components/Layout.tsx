import type { ReactNode } from 'react'
import { isValidEmail, safeImageUrl, type User } from '../api'
import type { Brand } from '../brand'

type LayoutProps = {
  brand: Brand
  user: User | null
  isAdmin: boolean
  currentPage: string
  onSignOut: () => void
  children: ReactNode
}

export default function Layout({ brand, user, isAdmin, currentPage, onSignOut, children }: LayoutProps) {
  const catalogPages = ['catalog', 'course', 'quiz', 'certificate']
  const logoSrc = safeImageUrl(brand.logoUrl) || '/vitaris-mark.jpg'

  return (
    <div>
      <a
        href="#contenido"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('contenido')?.focus()
        }}
      >
        Saltar al contenido
      </a>
      <header className="topbar">
        <a href="#/catalog" className="brand-link">
          <img className="brand-mark" src={logoSrc} alt="" width={32} height={32} />
          <span>{brand.name === '' ? 'Cursos' : brand.name}</span>
        </a>
        {user !== null && (
          <nav className="nav" aria-label="Principal">
            <a href="#/catalog" aria-current={catalogPages.includes(currentPage) ? 'page' : undefined}>Catálogo</a>
            {isAdmin && <a href="#/admin" aria-current={currentPage === 'admin' ? 'page' : undefined}>Administración</a>}
          </nav>
        )}
        {user !== null && (
          <div className="account">
            <span>{user.name !== '' ? user.name : user.email}</span>
            <button type="button" className="btn btn-secondary" onClick={onSignOut}>Salir</button>
          </div>
        )}
      </header>
      <main id="contenido" tabIndex={-1}>{children}</main>
      {isValidEmail(brand.supportEmail) && (
        <footer>
          <p>¿Necesitas ayuda? <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a></p>
        </footer>
      )}
    </div>
  )
}
