#Requires -Version 5.1
[CmdletBinding(DefaultParameterSetName = 'Preparacao')]
param(
    [Parameter(Mandatory, ParameterSetName = 'Preparacao')][switch]$SomentePreparar,
    [Parameter(Mandatory, ParameterSetName = 'Criacao')][switch]$ConfirmarCriacao
)

$ErrorActionPreference = 'Stop'
if (-not $SomentePreparar -and -not $ConfirmarCriacao) { throw 'Informe o modo de execucao.' }
if ($env:OS -ne 'Windows_NT') { throw 'Execute no Windows para usar DPAPI.' }

function New-ProtectedSecret {
    $bytes = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $random.GetBytes($bytes)
        ConvertTo-SecureString ([BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()) -AsPlainText -Force
    } finally {
        [Array]::Clear($bytes, 0, $bytes.Length)
        $random.Dispose()
    }
}

Push-Location (Split-Path -Parent $PSScriptRoot)
$previousEncoding = $OutputEncoding
$admin = $null
$migrator = $null
$saved = $null
$password = $null
$jwt = $null
$request = $null
try {
    $vault = 'secrets/helpdesk-api.clixml'
    $receipt = 'secrets/helpdesk-api-validado.json'
    foreach ($path in @($vault, $receipt)) {
        git check-ignore --quiet -- $path
        if ($LASTEXITCODE -ne 0) { throw 'O cofre e o registro de validacao precisam estar ignorados pelo Git.' }
    }

    if ($ConfirmarCriacao) {
        if (-not (Test-Path -LiteralPath 'C:/Projetos/Certificados/TiDB/isrgrootx1.pem' -PathType Leaf) -or
            -not (Test-Path -LiteralPath 'node_modules/mysql2' -PathType Container) -or
            -not (Test-Path -LiteralPath 'node_modules/tsx' -PathType Container)) {
            throw 'Confira a CA e as dependencias locais.'
        }
        if ((Read-Host 'Digite CRIAR hd_api helpdesk_pro para confirmar') -cne 'CRIAR hd_api helpdesk_pro') {
            throw 'Operacao cancelada.'
        }
        $migrator = Import-Clixml -LiteralPath 'secrets/helpdesk-migrator.clixml'
        if ($migrator.User -cnotmatch '^[A-Za-z0-9]+\.hd_migrator$' -or $migrator.Password -isnot [Security.SecureString]) {
            throw 'O cofre de migracao nao identifica o cluster esperado.'
        }
        $adminUser = $migrator.User -creplace '\.hd_migrator$', '.root'
        $apiUser = $migrator.User -creplace '\.hd_migrator$', '.hd_api'
    }

    if (-not (Test-Path -LiteralPath $vault)) {
        New-Item -ItemType Directory -Path 'secrets' -Force | Out-Null
        $password = New-ProtectedSecret
        $jwt = New-ProtectedSecret
        [pscustomobject]@{
            Id = [guid]::NewGuid().ToString('N')
            DbPassword = $password
            JwtSecret = $jwt
        } | Export-Clixml -LiteralPath $vault -NoClobber
    }
    $saved = Import-Clixml -LiteralPath $vault
    if ($saved.Id -cnotmatch '^[a-f0-9]{32}$' -or
        $saved.DbPassword -isnot [Security.SecureString] -or $saved.DbPassword.Length -ne 64 -or
        $saved.JwtSecret -isnot [Security.SecureString] -or $saved.JwtSecret.Length -ne 64) {
        throw 'Cofre invalido. Preserve-o e use o mesmo usuario e computador Windows.'
    }
    if ($SomentePreparar) {
        Write-Host 'Senha da API e segredo JWT protegidos pelo DPAPI.'
        return
    }

    $admin = Read-Host 'Senha da conta administrativa existente no TiDB' -AsSecureString
    if (-not $admin.Length) { throw 'Senha administrativa nao informada.' }
    $request = @{
        admin = $adminUser
        adminPassword = [Net.NetworkCredential]::new('', $admin).Password
        password = [Net.NetworkCredential]::new('', $saved.DbPassword).Password
    }
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $request | ConvertTo-Json -Compress | node --import tsx scripts/create-tidb-api.ts --confirmar-criacao
    if ($LASTEXITCODE -ne 0) { throw 'Validacao nao confirmada. Preserve o cofre da API.' }
    $validation = @{ Id = $saved.Id; User = $apiUser } | ConvertTo-Json -Compress
    [IO.File]::WriteAllText((Join-Path (Get-Location).Path $receipt), $validation)
} finally {
    if ($request) { $request.Clear() }
    if ($admin) { $admin.Dispose() }
    if ($migrator.Password -is [Security.SecureString]) { $migrator.Password.Dispose() }
    if ($saved.DbPassword -is [Security.SecureString]) { $saved.DbPassword.Dispose() }
    if ($saved.JwtSecret -is [Security.SecureString]) { $saved.JwtSecret.Dispose() }
    if ($password) { $password.Dispose() }
    if ($jwt) { $jwt.Dispose() }
    $OutputEncoding = $previousEncoding
    Pop-Location
}
