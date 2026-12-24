import type { InputHTMLAttributes, ReactNode } from 'react'
import { Field, Notice } from './components.styles.js'
export { Button } from './components.styles.js'

export function Input({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <Field>{label}<input {...props} /></Field>
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  return <Notice role="alert">{children}</Notice>
}

export function Loading() {
  return <p role="status">Carregando…</p>
}
