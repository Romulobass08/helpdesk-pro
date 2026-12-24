#Requires -Version 5.1
[CmdletBinding()]
param(
    [ValidateSet('Local', 'Backend', 'Frontend', 'InspecionarUpload')]
    [string]$Etapa = 'Local',
    [string]$OrigemApi,
    [string]$OrigemWeb
)

$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if ($Etapa -eq 'Local') {
        npm.cmd test
        if ($LASTEXITCODE -ne 0) { throw 'Falha nos testes.' }
        npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Falha no build completo.' }
        npm.cmd run build:web
        if ($LASTEXITCODE -ne 0) { throw 'Falha no build da Vercel.' }
        return
    }
    if ($Etapa -eq 'InspecionarUpload') {
        if (-not (Test-Path -LiteralPath 'vercel.json' -PathType Leaf)) { throw 'Configure o vercel.json a partir do exemplo.' }
        vercel deploy --dry --format=json
        if ($LASTEXITCODE -ne 0) { throw 'Falha na inspecao da Vercel.' }
        return
    }
    if ($OrigemWeb -cnotmatch '^https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$') { throw 'Informe a origem HTTPS exata do frontend.' }
    if ($Etapa -eq 'Backend' -and $OrigemApi -cnotmatch '^https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$') {
        throw 'Informe a origem HTTPS exata da API.'
    }
    $origem = if ($Etapa -eq 'Backend') { $OrigemApi } else { $OrigemWeb }
    $health = Invoke-RestMethod "$origem/api/health" -TimeoutSec 90 -MaximumRedirection 0
    if ($health.status -ne $true) { throw 'Health check nao confirmado.' }
    if ($Etapa -eq 'Backend') {
        $preflight = Invoke-WebRequest "$origem/api/auth/login" -UseBasicParsing -Method Options `
            -TimeoutSec 30 -MaximumRedirection 0 -Headers @{
                Origin = $OrigemWeb
                'Access-Control-Request-Method' = 'POST'
                'Access-Control-Request-Headers' = 'content-type'
            }
        if ($preflight.Headers['Access-Control-Allow-Origin'] -cne $OrigemWeb `
            -or $preflight.Headers['Access-Control-Allow-Credentials'] -ne 'true') {
            throw 'A API nao confirmou o CORS da origem esperada.'
        }
        try {
            Invoke-WebRequest "$origem/api/auth/register" -UseBasicParsing -Method Post -Headers @{ Origin = $OrigemWeb } `
                -ContentType 'application/json' -Body '{}' -TimeoutSec 30 -MaximumRedirection 0 | Out-Null
            throw 'O cadastro deveria retornar HTTP 403.'
        } catch {
            if (-not $_.Exception.Response -or [int]$_.Exception.Response.StatusCode -ne 403) { throw 'Bloqueio do cadastro nao confirmado.' }
        }
    }
    Write-Host 'Verificacao concluida.'
} finally {
    Pop-Location
}
