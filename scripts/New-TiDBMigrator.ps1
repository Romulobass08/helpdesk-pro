#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9]+\.root$')][string]$UsuarioAdmin,
    [switch]$ConfirmarCriacao
)

$ErrorActionPreference = 'Stop'
if (-not $ConfirmarCriacao) { throw 'A criacao da conta exige -ConfirmarCriacao.' }
if ($env:OS -ne 'Windows_NT') { throw 'Execute no Windows para usar DPAPI.' }
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $path = 'secrets/helpdesk-migrator.clixml'
    git check-ignore --quiet -- $path
    if ($LASTEXITCODE -ne 0) { throw 'O cofre precisa estar ignorado pelo Git.' }
    if (-not (Test-Path 'C:/Projetos/Certificados/TiDB/isrgrootx1.pem' -PathType Leaf) `
        -or -not (Test-Path 'node_modules/mysql2' -PathType Container) `
        -or -not (Test-Path 'node_modules/tsx' -PathType Container)) { throw 'Confira a CA e as dependencias locais.' }
    $username = ($UsuarioAdmin -split '\.')[0] + '.hd_migrator'
    if ((Read-Host 'Digite CRIAR hd_migrator helpdesk_pro para confirmar') -cne 'CRIAR hd_migrator helpdesk_pro') {
        throw 'Operacao cancelada.'
    }
    $admin = Read-Host 'Senha da conta administrativa do TiDB' -AsSecureString
    try {
        if (-not (Test-Path -LiteralPath $path)) {
            New-Item -ItemType Directory -Path 'secrets' -Force | Out-Null
            $random = [Security.Cryptography.RandomNumberGenerator]::Create()
            $bytes = New-Object byte[] 32
            try {
                $random.GetBytes($bytes)
                $secret = ConvertTo-SecureString ([BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()) -AsPlainText -Force
                [pscustomobject]@{ User = $username; Password = $secret } | Export-Clixml -LiteralPath $path -NoClobber
            } finally {
                if ($secret) { $secret.Dispose() }
                [Array]::Clear($bytes, 0, $bytes.Length)
                $random.Dispose()
            }
        }
        $saved = Import-Clixml -LiteralPath $path
        if ($saved.User -cne $username -or $saved.Password -isnot [Security.SecureString]) {
            throw 'O cofre existente nao corresponde a conta de migracao.'
        }
        $request = @{ admin = $UsuarioAdmin
            adminPassword = [Net.NetworkCredential]::new('', $admin).Password
            password = [Net.NetworkCredential]::new('', $saved.Password).Password }
        $previousEncoding = $OutputEncoding
        try {
            $OutputEncoding = [Text.UTF8Encoding]::new($false)
            $request | ConvertTo-Json -Compress | node --import tsx scripts/create-migrator.ts --confirmar-criacao
            if ($LASTEXITCODE -ne 0) { throw 'Operacao nao confirmada. Preserve o cofre e confira o estado antes de repetir.' }
        } finally {
            $OutputEncoding = $previousEncoding
            $request.Clear()
            $saved.Password.Dispose()
        }
    } finally { $admin.Dispose() }
} finally { Pop-Location }
