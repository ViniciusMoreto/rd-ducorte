import { CalendarDays, Clock, LayoutDashboard, LogOut, Scissors, Settings, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const sair = () => { logout(); navigate('/') }
  return (
    <div className="admin-layout">
      <aside className="sidebar" aria-label="Menu administrativo">
        <div style={{ padding: '0.4rem 0.9rem 1rem', borderBottom: '1px solid #222', marginBottom: '0.8rem' }}>
          <strong style={{ fontFamily: 'var(--font-title)', fontSize: '1.2rem' }}>RD DuCorte</strong>
          <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{user?.nome} · Administrador</div>
        </div>
        <NavLink to="/admin" end><LayoutDashboard size={18} /> Dashboard</NavLink>
        <NavLink to="/admin/agendamentos"><CalendarDays size={18} /> Agendamentos</NavLink>
        <NavLink to="/admin/clientes"><Users size={18} /> Clientes</NavLink>
        <NavLink to="/admin/servicos"><Scissors size={18} /> Serviços</NavLink>
        <NavLink to="/admin/profissionais"><Users size={18} /> Profissionais</NavLink>
        <NavLink to="/admin/horarios"><Clock size={18} /> Horários</NavLink>
        <NavLink to="/admin/configuracoes"><Settings size={18} /> Configurações</NavLink>
        <button type="button" onClick={sair}><LogOut size={18} /> Sair</button>
      </aside>
      <div className="admin-main"><Outlet /></div>
    </div>
  )
}
