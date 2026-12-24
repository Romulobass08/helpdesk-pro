#Requires -Version 5.1
[CmdletBinding()]
param([string]$OpenSsl)

$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if (-not (Select-String -LiteralPath '.gitignore' -Pattern '^/?\.env$' -Quiet)) {
        throw 'Inclua .env no .gitignore antes de gerar as credenciais.'
    }
    # Quando houver um repositorio, confirme que a regra esta efetiva.
    $git = Get-Command git.exe -ErrorAction SilentlyContinue
    if ($git) {
        try {
            $ErrorActionPreference = 'Continue'
            $inside = & $git.Source rev-parse --is-inside-work-tree 2>$null
        } finally { $ErrorActionPreference = 'Stop' }
        if ($LASTEXITCODE -eq 0 -and $inside -eq 'true') {
            & $git.Source check-ignore --quiet -- .env
            if ($LASTEXITCODE -ne 0) { throw 'O Git precisa ignorar .env, e o arquivo deve estar fora do indice.' }
        }
    }

    @'
const fs = require('node:fs')
const { randomBytes } = require('node:crypto')
const { parseEnv } = require('node:util')
const keys = ['DB_PASSWORD', 'MYSQL_ROOT_PASSWORD', 'JWT_SECRET']
const path = '.env'

try {
  const template = fs.readFileSync('.env.example', 'utf8')
  const defaults = parseEnv(template)
  if (defaults.NODE_ENV !== 'development' || defaults.DB_PROFILE !== 'local'
      || defaults.DB_HOST !== 'localhost' || keys.some(key => !/^<[^<>]+>$/.test(defaults[key] ?? ''))) {
    throw new Error('O modelo precisa identificar um ambiente local e usar placeholders para os segredos.')
  }
  const exists = fs.existsSync(path)
  if (exists && !fs.lstatSync(path).isFile()) throw new Error('.env precisa ser um arquivo local regular.')
  const original = exists ? fs.readFileSync(path, 'utf8') : template
  let content = original
  const current = parseEnv(content)
  for (const key of Object.keys(defaults)) {
    if (!keys.includes(key) && current[key] !== defaults[key]) {
      throw new Error('Configuracao local divergente em ' + key + '. O arquivo foi preservado.')
    }
  }

  for (const key of keys) {
    const value = current[key]
    if (value !== defaults[key]) {
      if (!value || value.startsWith('<') || Buffer.byteLength(value) < (key === 'JWT_SECRET' ? 32 : 16)) {
        throw new Error('Confira ' + key + ' localmente. O arquivo existente foi preservado.')
      }
      continue
    }
    const assignment = new RegExp('^' + key + '=[^\\r\\n]*', 'gm')
    if ((content.match(assignment) ?? []).length !== 1) throw new Error('Ajuste a linha de ' + key + ' no formato CHAVE=valor.')
    content = content.replace(assignment, key + '=' + randomBytes(32).toString('hex'))
  }
  const resolved = parseEnv(content)
  if (new Set(keys.map(key => resolved[key])).size !== keys.length) {
    throw new Error('As senhas MySQL e o segredo JWT devem ser distintos. O arquivo foi preservado.')
  }
  for (const key of Object.keys(defaults)) {
    if (process.env[key] !== undefined && process.env[key] !== resolved[key]) {
      throw new Error('Variavel de processo conflitante: ' + key + '. O arquivo foi preservado.')
    }
  }

  if (!exists) fs.writeFileSync(path, content, { flag: 'wx', mode: 0o600 })
  else if (content !== original) {
    const temporary = '.env.init-' + randomBytes(8).toString('hex')
    try {
      fs.writeFileSync(temporary, content, { flag: 'wx', mode: 0o600 })
      if (fs.readFileSync(path, 'utf8') !== original) throw new Error('.env mudou durante a inicializacao. Tente novamente.')
      fs.renameSync(temporary, path)
    } finally {
      if (fs.existsSync(temporary)) fs.unlinkSync(temporary)
    }
  }
  console.log(content === original && exists ? '.env local preservado.' : '.env local configurado.')
} catch (error) {
  console.error(error.code ? 'Falha ao acessar os arquivos locais de configuracao.' : error.message)
  process.exitCode = 1
}
'@ | node
    if ($LASTEXITCODE -ne 0) { throw 'Inicializacao do .env interrompida.' }

    $tlsFiles = @('certs/mysql/ca.pem', 'certs/mysql/server-cert.pem', 'certs/mysql/server-key.pem')
    $missing = @($tlsFiles | Where-Object { -not (Test-Path -LiteralPath $_ -PathType Leaf) })
    if ($missing.Count) {
        if ((Test-Path -LiteralPath 'certs/mysql') -or (Test-Path -LiteralPath 'certs/mysql-ca-private')) {
            throw 'TLS local incompleto. Revise os certificados existentes antes de continuar.'
        }
        & "$PSScriptRoot/New-LocalMySqlTls.ps1" -OpenSsl $OpenSsl
    }
} finally {
    Pop-Location
}
