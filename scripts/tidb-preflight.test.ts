import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Connection } from 'mysql2/promise'
import { readSchemaMetadata } from './tidb-preflight.js'

test('schema oculto não produz inventário vazio', async () => {
  let queries = 0
  const admin = {
    query: (async () => {
      queries++
      return [[], []]
    }) as unknown as Connection['query'],
  }

  assert.deepEqual(await readSchemaMetadata(admin), {
    charset: null, collation: null, objetos: null,
  })
  assert.equal(queries, 1)
})

test('inventário administrativo inclui views e aceita uma lista vazia quando o schema é visível', async () => {
  for (const objects of [[], [{ nome: 'vw_chamados', tipo: 'VIEW' }]]) {
    const admin = {
      query: (async (sql: string, parameters: string[]) => {
        assert.deepEqual(parameters, ['helpdesk_pro'])
        if (sql.includes('SCHEMATA')) return [[{ charset: 'utf8mb4', collation: 'utf8mb4_bin' }], []]
        assert.match(sql, /information_schema\.TABLES/)
        assert.doesNotMatch(sql, /TABLE_TYPE\s*=/)
        return [objects, []]
      }) as unknown as Connection['query'],
    }

    assert.deepEqual(await readSchemaMetadata(admin), {
      charset: 'utf8mb4', collation: 'utf8mb4_bin', objetos: objects,
    })
  }
})
