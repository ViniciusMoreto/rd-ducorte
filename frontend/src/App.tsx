import { Route, Routes } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout'
import AdminLayout from './layouts/AdminLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import Home from './pages/Home'
import Agendar from './pages/Agendar'
import Login from './pages/Login'
import Cadastro from './pages/Cadastro'
import ConfirmarEmail from './pages/ConfirmarEmail'
import Setup from './pages/Setup'
import RecuperarSenha from './pages/RecuperarSenha'
import RedefinirSenha from './pages/RedefinirSenha'
import MeuPerfil from './pages/MeuPerfil'
import NotFound from './pages/NotFound'
import Dashboard from './pages/admin/Dashboard'
import AgendamentosAdmin from './pages/admin/Agendamentos'
import ClientesAdmin from './pages/admin/Clientes'
import ServicosAdmin from './pages/admin/Servicos'
import ProfissionaisAdmin from './pages/admin/Profissionais'
import HorariosAdmin from './pages/admin/Horarios'
import ConfiguracoesAdmin from './pages/admin/Configuracoes'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/agendar" element={<Agendar />} />
        <Route path="/login" element={<Login />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/setup" element={<Setup />} />
        <Route path="/recuperar-senha" element={<RecuperarSenha />} />
        <Route path="/redefinir-senha" element={<RedefinirSenha />} />
        <Route path="/confirmar-email" element={<ConfirmarEmail />} />
        <Route path="/meu-perfil" element={<ProtectedRoute><MeuPerfil /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/admin" element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="agendamentos" element={<AgendamentosAdmin />} />
        <Route path="clientes" element={<ClientesAdmin />} />
        <Route path="servicos" element={<ServicosAdmin />} />
        <Route path="profissionais" element={<ProfissionaisAdmin />} />
        <Route path="horarios" element={<HorariosAdmin />} />
        <Route path="configuracoes" element={<ConfiguracoesAdmin />} />
      </Route>
    </Routes>
  )
}
