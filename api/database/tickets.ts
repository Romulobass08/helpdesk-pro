import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import type { User } from './store.js'

export const priorities = ['baixa', 'normal', 'alta', 'urgente'] as const
export const statuses = ['aberto', 'em_atendimento', 'resolvido'] as const
export type Status = typeof statuses[number]
export type Priority = typeof priorities[number]
export type QueueFilters = { busca?: string; prioridade?: Priority; categoria?: string; responsavel?: string }

const ticketSelect = `SELECT c.id,c.clienteId,c.atendenteId,c.categoriaId,c.titulo,c.descricao,c.prioridade,c.status,c.criadoEm,
  k.nome AS categoria, u.nome AS cliente, a.nome AS atendente
  FROM TblChamado c JOIN TblCategoria k ON k.id=c.categoriaId
  JOIN TblUsuario u ON u.id=c.clienteId LEFT JOIN TblUsuario a ON a.id=c.atendenteId`
const messageSelect = `SELECT m.id,m.ordem,m.autorId,m.texto,m.criadoEm,u.nome AS autor
  FROM TblMensagem m JOIN TblUsuario u ON u.id=m.autorId`

export function ticketStore(pool: Pool) {
  async function ticket(user: User, id: number) {
    const [[row]] = await pool.execute<RowDataPacket[]>(
      `${ticketSelect} WHERE c.id=? AND (? <> 'cliente' OR c.clienteId=?)`, [id,user.papel,user.id])
    return row
  }
  return {
    ticket,
    async categories() {
      const [rows] = await pool.execute<RowDataPacket[]>('SELECT id,nome FROM TblCategoria ORDER BY nome')
      return rows
    },
    async overview(user: User) {
      const [rows] = await pool.execute<RowDataPacket[]>(`SELECT status, COUNT(*) AS total FROM TblChamado
        WHERE (? <> 'cliente' OR clienteId=?) GROUP BY status`, [user.papel,user.id])
      return rows
    },
    async metrics(user: User, includeTeam: boolean) {
      const scope = "WHERE (? <> 'cliente' OR c.clienteId=?)"
      const params = [user.papel, user.id]
      const [[distribution], [days], [team]] = await Promise.all([
        pool.execute<RowDataPacket[]>(`
          SELECT k.nome AS categoria,c.prioridade,COUNT(*) AS total FROM TblChamado c
          JOIN TblCategoria k ON k.id=c.categoriaId ${scope}
          GROUP BY k.nome,c.prioridade`, params),
        pool.execute<RowDataPacket[]>(`
          SELECT DATE_FORMAT(c.criadoEm,'%Y-%m-%d') AS dia,COUNT(*) AS abertos FROM TblChamado c
          ${scope} AND c.criadoEm >= UTC_DATE() - INTERVAL 29 DAY
          GROUP BY dia ORDER BY dia`, params),
        includeTeam ? pool.execute<RowDataPacket[]>(`
          SELECT a.nome AS nome, COUNT(*) AS total FROM TblChamado c
          JOIN TblUsuario a ON a.id=c.atendenteId ${scope}
          GROUP BY a.id,a.nome ORDER BY total DESC,a.nome`, params) : Promise.resolve([[]]),
      ])
      return { distribution, days, team }
    },
    async list(user: User, status: Status | undefined, before: number, filters: QueueFilters = {}, includeUnread = false) {
      const conditions: string[] = []
      const values: (string | number | null)[] = [user.papel, user.id, status ?? null, status ?? null, before]
      if (filters.busca) {
        conditions.push('(LOCATE(?,c.titulo)>0 OR LOCATE(?,u.nome)>0)')
        values.push(filters.busca, filters.busca)
      }
      if (filters.prioridade) { conditions.push('c.prioridade=?'); values.push(filters.prioridade) }
      if (filters.categoria) { conditions.push('k.nome=?'); values.push(filters.categoria) }
      if (filters.responsavel === 'sem') conditions.push('c.atendenteId IS NULL')
      else if (filters.responsavel) { conditions.push('LOCATE(?,a.nome)>0'); values.push(filters.responsavel) }
      const extra = conditions.length ? ' AND ' + conditions.join(' AND ') : ''
      const [rows] = await pool.execute<RowDataPacket[]>(`${ticketSelect}
        WHERE (? <> 'cliente' OR c.clienteId=?) AND (? IS NULL OR c.status=?) AND c.id<?${extra}
        ORDER BY c.id DESC LIMIT 21`, values)
      const items = rows.slice(0,20)
      if (includeUnread && items.length) {
        const placeholders = items.map(() => '?').join(',')
        const [unread] = await pool.execute<RowDataPacket[]>(`
          SELECT m.chamadoId,COUNT(*) AS total FROM TblMensagem m
          JOIN TblChamado c ON c.id=m.chamadoId
          LEFT JOIN TblLeitura l ON l.chamadoId=m.chamadoId AND l.usuarioId=?
          WHERE m.chamadoId IN (${placeholders}) AND (? <> 'cliente' OR c.clienteId=?)
            AND m.autorId<>? AND m.ordem>COALESCE(l.ordem,0)
          GROUP BY m.chamadoId`, [user.id, ...items.map(item => item.id), user.papel, user.id, user.id])
        const unreadByTicket = new Map(unread.map(row => [row.chamadoId, Number(row.total)]))
        for (const item of items) item.naoLidas = unreadByTicket.get(item.id) ?? 0
      }
      return { items, next: rows.length > 20 ? rows[19].id : null }
    },
    async create(user: User, input: { titulo: string; descricao: string; categoriaId: number; prioridade: Priority }) {
      const [result] = await pool.execute<ResultSetHeader>(`INSERT INTO TblChamado (clienteId,categoriaId,titulo,descricao,prioridade)
        SELECT ?,id,?,?,? FROM TblCategoria WHERE id=?`, [user.id,input.titulo,input.descricao,input.prioridade,input.categoriaId])
      return result.affectedRows ? result.insertId : null
    },
    async update(user: User, id: number, status: Status, priority: Priority) {
      const [result] = await pool.execute<ResultSetHeader>(`UPDATE TblChamado SET status=?,prioridade=?,
        atendenteId=IF(?='aberto',NULL,COALESCE(atendenteId,?))
        WHERE id=? AND (?='admin' OR (?='atendente' AND (atendenteId IS NULL OR atendenteId=?)))`,
      [status,priority,status,user.id,id,user.papel,user.papel,user.id])
      return result.affectedRows > 0
    },
    async messages(id: number, before?: number) {
      const [rows] = await pool.execute<RowDataPacket[]>(`${messageSelect} WHERE m.chamadoId=? AND m.ordem<?
        ORDER BY m.ordem DESC LIMIT 51`, [id,before ?? 4_294_967_296])
      return { items: rows.slice(0,50).reverse(), next: rows.length > 50 ? rows[49].ordem : null }
    },
    async send(id: number, user: User, reference: string, text: string) {
      const connection = await pool.getConnection()
      try {
        await connection.beginTransaction()
        // Ordena mensagens da mesma conversa mesmo com conexões em nós TiDB diferentes.
        const [[ticket]] = await connection.execute<RowDataPacket[]>(
          'SELECT ultimaMensagem FROM TblChamado WHERE id=? FOR UPDATE', [id])
        const [[existing]] = await connection.execute<RowDataPacket[]>(`SELECT id,ordem,autorId,texto,criadoEm FROM TblMensagem
          WHERE chamadoId=? AND autorId=? AND referencia=? FOR UPDATE`, [id,user.id,reference])
        if (existing) {
          await connection.commit()
          return existing.texto === text ? { message: { ...existing, autor: user.nome }, created: false } : undefined
        }
        const order = Number(ticket.ultimaMensagem) + 1
        await connection.execute('INSERT INTO TblMensagem (chamadoId,autorId,ordem,referencia,texto) VALUES (?,?,?,?,?)',
          [id,user.id,order,reference,text])
        await connection.execute('UPDATE TblChamado SET ultimaMensagem=? WHERE id=?', [order,id])
        const [[message]] = await connection.execute<RowDataPacket[]>(`${messageSelect} WHERE m.chamadoId=? AND m.ordem=?`, [id,order])
        await connection.commit()
        return { message, created: true }
      } catch (error) {
        await connection.rollback()
        throw error
      } finally { connection.release() }
    },
    async read(id: number, user: User, order: number) {
      await pool.execute(`INSERT INTO TblLeitura (chamadoId,usuarioId,ordem)
        SELECT chamadoId,?,ordem FROM TblMensagem WHERE chamadoId=? AND ordem=?
        ON DUPLICATE KEY UPDATE ordem=GREATEST(TblLeitura.ordem,VALUES(ordem))`, [user.id,id,order])
      const [[row]] = await pool.execute<RowDataPacket[]>(`SELECT r.usuarioId,r.ordem FROM TblLeitura r
        JOIN TblMensagem m ON m.chamadoId=r.chamadoId AND m.ordem=?
        WHERE r.chamadoId=? AND r.usuarioId=?`, [order,id,user.id])
      return row
    },
    async receipts(id: number) {
      const [rows] = await pool.execute<RowDataPacket[]>('SELECT usuarioId,ordem FROM TblLeitura WHERE chamadoId=?', [id])
      return rows
    },
  }
}
export type Tickets = ReturnType<typeof ticketStore>
