import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Button, ErrorMessage, Input, Loading } from '../components/components.js'
import { api, errorMessage, useAuth } from '../contexts/AuthContext.js'
import { LoginCard, LoginLayout } from './Login.styles.js'

export function Login() {
  const auth = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [demoAvailable, setDemoAvailable] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void api.get('/auth/demo', { signal: controller.signal }).then(response => {
      setDemoAvailable(response.data.resultado?.[0]?.disponivel === true)
    }).catch(() => {})
    return () => controller.abort()
  }, [])
  if (auth.loading) return <LoginLayout><LoginCard><Loading /></LoginCard></LoginLayout>
  if (auth.user) return <Navigate to="/" replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try { await auth.login({ email: String(fields.get('email')), senha: String(fields.get('senha')) }) }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  return <LoginLayout><LoginCard>
    <header><h1>HelpDesk Pro</h1><p>Entre para acompanhar o atendimento e conversar sobre seus chamados.</p></header>
    {(error || auth.restoreError) && <ErrorMessage>{error || auth.restoreError}</ErrorMessage>}
    <form onSubmit={submit} aria-busy={busy}>
      <Input label="E-mail" name="email" type="email" autoComplete="username" required maxLength={254} />
      <Input label="Senha" name="senha" type="password" autoComplete="current-password" required minLength={12} maxLength={72} />
      <Button disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</Button>
    </form>
    {demoAvailable && <Button type="button" disabled={busy} onClick={async () => {
      setBusy(true)
      setError('')
      try { await auth.demo() }
      catch (failure) { setError(errorMessage(failure)) }
      finally { setBusy(false) }
    }}>Experimentar demonstração</Button>}
    {auth.restoreError && <Button onClick={() => void auth.restore()}>Restaurar sessão</Button>}
  </LoginCard></LoginLayout>
}
