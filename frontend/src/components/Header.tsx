import { useState } from 'react'
import { Calendar, LogOut, Menu, Scissors, User, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function Header() {
  const { user, logout, isAdmin } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const close = () => setOpen(false)
  const sair = () => { logout(); close(); navigate('/') }

  return (
    <header className="header">
      <div className="container header-inner">
        <Link to="/" className="logo" onClick={close}>
          <span className="logo-mark"><Scissors size={20} /></span>
          <span>RD DuCorte<small>Barbearia · Piracicaba</small></span>
        </Link>
        <nav className="nav" aria-label="Navegação principal">
          <NavLink to="/">Início</NavLink>
          <NavLink to="/#servicos">Serviços</NavLink>
          <NavLink to="/#profissionais">Profissionais</NavLink>
          <NavLink to="/#sobre">Sobre</NavLink>
          <NavLink to="/#contato">Contato</NavLink>
        </nav>
        <div className="header-actions">
          <Link className="btn btn-gold btn-sm desktop-only" to="/agendar"><Calendar size={16} /> Agendar horário</Link>
          {user ? (
            <>
              <Link className="btn btn-ghost btn-sm desktop-only" to={isAdmin ? '/admin' : '/meu-perfil'}>
                <User size={16} /> Minha conta
              </Link>
              <button type="button" className="btn btn-ghost btn-sm desktop-only" onClick={sair}><LogOut size={16} /> Sair</button>
            </>
          ) : (
            <Link className="btn btn-outline btn-sm desktop-only" to="/login">Entrar</Link>
          )}
          <button type="button" className="menu-btn" aria-label="Abrir menu" onClick={() => setOpen(!open)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      <div className={`container mobile-nav ${open ? 'open' : ''}`}>
        <Link to="/" onClick={close}>Início</Link>
        <Link to="/#servicos" onClick={close}>Serviços</Link>
        <Link to="/#profissionais" onClick={close}>Profissionais</Link>
        <Link to="/#sobre" onClick={close}>Sobre</Link>
        <Link to="/#contato" onClick={close}>Contato</Link>
        <Link to="/agendar" onClick={close}>Agendar horário</Link>
        {user ? (
          <>
            <Link to={isAdmin ? '/admin' : '/meu-perfil'} onClick={close}>Minha conta</Link>
            <button type="button" onClick={sair}>Sair</button>
          </>
        ) : (
          <Link to="/login" onClick={close}>Entrar / Criar conta</Link>
        )}
      </div>
    </header>
  )
}
