import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hasExactApiGrants } from './create-tidb-api.js'

const grants = [
  "GRANT USAGE ON *.* TO 'prefix.hd_api'@'%'",
  "GRANT SELECT ON `helpdesk_pro`.`TblUsuario` TO 'prefix.hd_api'@'%'",
  "GRANT SELECT ON helpdesk_pro.TblCategoria TO 'prefix.hd_api'@'%'",
  "GRANT SELECT, INSERT, UPDATE, DELETE ON helpdesk_pro.TblSessao TO 'prefix.hd_api'@'%'",
  "GRANT INSERT, SELECT ON helpdesk_pro.TblSessaoTokenAnterior TO 'prefix.hd_api'@'%'",
  "GRANT SELECT, INSERT ON helpdesk_pro.TblMensagem TO 'prefix.hd_api'@'%'",
  "GRANT SELECT, INSERT, UPDATE ON helpdesk_pro.TblChamado TO 'prefix.hd_api'@'%'",
  "GRANT SELECT, INSERT, UPDATE ON helpdesk_pro.TblLeitura TO 'prefix.hd_api'@'%'",
]

test('aceita somente a matriz completa com os privilégios por tabela', () => {
  assert.equal(hasExactApiGrants(grants), true)
  assert.equal(hasExactApiGrants(grants.slice(0, -1)), false)
  assert.equal(hasExactApiGrants([...grants, "GRANT SELECT ON helpdesk_pro.* TO 'prefix.hd_api'@'%'"]), false)
  assert.equal(hasExactApiGrants([...grants, "GRANT SELECT ON *.* TO 'prefix.hd_api'@'%'"]), false)
  assert.equal(hasExactApiGrants([...grants, "GRANT 'editor' TO 'prefix.hd_api'@'%'"]), false)
  assert.equal(hasExactApiGrants([...grants.slice(0, -1), grants.at(-1) + ' WITH GRANT OPTION']), false)
})
