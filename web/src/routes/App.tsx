import { SupportDemo } from '../pages/Demo.js'
import { SupportGuide } from '../pages/SupportGuide.js'
import { useState } from 'react'
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Button, ErrorMessage, Loading } from '../components/components.js'
import { AuthProvider, errorMessage, useAuth } from '../contexts/AuthContext.js'
import { Dashboard } from '../pages/Dashboard.js'
import { Login } from '../pages/Login.js'
import { TicketPage } from '../pages/TicketPage.js'
import { Main, Shell, Sidebar } from './App.styles.js'

const roles = { admin: 'Administrador', atendente: 'Atendente', cliente: 'Cliente' }

function Workspace() {
  const { pathname } = useLocation()
  const auth = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (!auth.user && pathname === '/') return <Login />
  if (auth.loading) return <Main><Loading /></Main>
  if (!auth.user) return <Navigate to="/login" replace />

  async function logout() {
    setBusy(true)
    setError('')
    try { await auth.logout() }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  return <Shell>
    <Sidebar>
      <strong>HelpDesk Pro</strong>
      <nav aria-label="Navegação principal"><NavLink to="/" end>Visão geral</NavLink><NavLink to="/como-funciona">Como funciona</NavLink></nav>
      <footer>
        <div>{auth.user.nome}<br /><small>{roles[auth.user.papel]}</small></div>
        <Button disabled={busy} onClick={() => void logout()}>Sair</Button>
      </footer>
    </Sidebar>
    <Main>{error && <ErrorMessage>{error}</ErrorMessage>}<Outlet /></Main>
  </Shell>
}

export function App() {
  return <BrowserRouter><Routes>
    <Route path="/demo" element={<SupportDemo />} />
    <Route path="/como-funciona" element={<SupportGuide />} />
    <Route element={<AuthProvider><Outlet /></AuthProvider>}>
    <Route path="/login" element={<Login />} />
    <Route element={<Workspace />}>
      <Route index element={<Dashboard />} />
      <Route path="/chamados/:id" element={<TicketPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes></BrowserRouter>
}
