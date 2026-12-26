import { api, type Envelope } from '../contexts/AuthContext.js'

export const priorityLabels = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta', urgente: 'Urgente' }
export const statusLabels = { aberto: 'Aberto', em_atendimento: 'Em atendimento', resolvido: 'Resolvido' }
export type Status = keyof typeof statusLabels
export type Priority = keyof typeof priorityLabels
export type Ticket = { etapaDemo?: string | null; naoLidas?: number;
  id: number; titulo: string; descricao: string; categoria: string; cliente: string; atendente: string | null
  prioridade: Priority; status: Status; criadoEm: string
}
export type Category = { id: number; nome: string }
export type Message = { id: number; ordem: number; autorId: number; autor: string; texto: string; criadoEm: string }
export type Receipt = { usuarioId: number; ordem: number }
export type History = { items: Message[]; next: number | null; receipts: Receipt[] }

export async function request<T>(token: string, method: string, url: string, data?: unknown, signal?: AbortSignal) {
  const response = await api.request<Envelope<T>>({ method, url, data, signal, headers: { Authorization: 'Bearer ' + token } })
  return response.data.resultado
}
