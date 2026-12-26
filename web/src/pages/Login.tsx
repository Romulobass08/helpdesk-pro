import { Link } from 'react-router-dom'
import { DemoAccess } from '../DemoAccess.js'
import { isTemporaryReadError } from '../demo-read.js'
import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Button, ErrorMessage, Input } from '../components/components.js'
import { api, errorMessage, useAuth } from '../contexts/AuthContext.js'
import { LoginCard, LoginLayout } from './Login.styles.js'

export function Login() {
  const auth = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [demoRetry, setDemoRetry] = useState(0)
  if (auth.user) return <Navigate to="/" replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || auth.loading) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try { await auth.login({ email: String(fields.get('email')), senha: String(fields.get('senha')) }) }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  return <LoginLayout><LoginCard>
    <header><h1>HelpDesk Pro</h1><p>Entre para acompanhar o atendimento e conversar sobre seus chamados.</p></header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <form onSubmit={submit} aria-busy={busy}>
      <Input label="E-mail" name="email" type="email" autoComplete="username" required maxLength={254} />
      <Input label="Senha" name="senha" type="password" autoComplete="current-password" required minLength={12} maxLength={72} />
      <Button disabled={busy || auth.loading}>{busy ? 'Entrando…' : 'Entrar'}</Button>
    </form>
    <Link to="/demo">Experimentar simulação sem conta</Link>
    <DemoAccess api={api} Button={Button} disabled={busy || auth.loading} recover={demoRetry} enter={async () => {
      setBusy(true)
      setError('')
      try { await auth.demo() }
      catch (failure) {
        if (isTemporaryReadError(failure)) setDemoRetry(value => value + 1)
        else setError(errorMessage(failure))
      }
      finally { setBusy(false) }
    }} />
    {auth.restoreError && <Button disabled={auth.loading || busy} onClick={() => void auth.restore()}>Restaurar sessão</Button>}

  </LoginCard></LoginLayout>
}
