#Requires -Version 5.1
[CmdletBinding(DefaultParameterSetName = 'Inspecao')]
param(
    [Parameter(Mandatory, ParameterSetName = 'Migracao')][switch]$ConfirmarMigracoes,
    [Parameter(Mandatory, ParameterSetName = 'Inspecao')][switch]$SomenteInspecao
)

$ErrorActionPreference = 'Stop'
if (-not $ConfirmarMigracoes -and -not $SomenteInspecao) { throw 'Informe o modo de execucao.' }
if ($env:OS -ne 'Windows_NT') { throw 'Use o mesmo Windows e usuario que criaram o cofre DPAPI.' }
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if ($ConfirmarMigracoes -and (Read-Host 'Digite APLICAR helpdesk_pro para confirmar') -cne 'APLICAR helpdesk_pro') { throw 'Operacao cancelada.' }
    $vault = Import-Clixml -LiteralPath 'secrets/helpdesk-migrator.clixml'
    if ($vault.User -cnotmatch '^[A-Za-z0-9]+\.hd_migrator$' -or $vault.Password -isnot [Security.SecureString]) {
        throw 'O cofre nao corresponde a conta de migracao.'
    }
    $previousEncoding = $OutputEncoding
    try {
        $admin = Read-Host 'Senha da conta administrativa do TiDB para consultar metadados' -AsSecureString
        $request = @{
            user = $vault.User
            password = [Net.NetworkCredential]::new('', $vault.Password).Password
            adminPassword = [Net.NetworkCredential]::new('', $admin).Password
        }
        $OutputEncoding = [Text.UTF8Encoding]::new($false)
        if ($SomenteInspecao) {
            $request | ConvertTo-Json -Compress | node --import tsx scripts/inspect-tidb-migrations.ts
            exit $LASTEXITCODE
        }
        $request | ConvertTo-Json -Compress | node --import tsx scripts/migrate-tidb.ts --confirmar-migracoes
        if ($LASTEXITCODE -ne 0) { throw 'Migracoes nao homologadas.' }
    } finally {
        $OutputEncoding = $previousEncoding
        if ($request) { $request.Clear() }
        if ($admin) { $admin.Dispose() }
        $vault.Password.Dispose()
    }
} finally { Pop-Location }
