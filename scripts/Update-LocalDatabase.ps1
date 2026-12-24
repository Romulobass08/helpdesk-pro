#Requires -Version 5.1

$ErrorActionPreference = 'Stop'

function Invoke-DockerStep {
    param(
        [string]$FailureMessage,
        [string[]]$DockerArguments,
        [string]$StandardInput
    )

    # No PowerShell 5.1, stderr pode virar um erro do script.
    # O código de saída do Docker determina o resultado da etapa.
    $ErrorActionPreference = 'Continue'
    if ($PSBoundParameters.ContainsKey('StandardInput')) {
        $StandardInput | & $docker.Source @DockerArguments *> $null
    } else {
        & $docker.Source @DockerArguments *> $null
    }
    if ($LASTEXITCODE -ne 0) { throw $FailureMessage }
}

$docker = Get-Command docker.exe -CommandType Application -ErrorAction SilentlyContinue
if (-not $docker) { throw 'Docker indisponível. Confira a instalação e o PATH.' }

$projectRoot = Split-Path -Parent $PSScriptRoot
$compose = @('compose', '--file', (Join-Path $projectRoot 'compose.yaml'), '--project-name', 'portfolio-helpdesk')
$migration = '003_atendimento.sql'

Push-Location -LiteralPath $projectRoot
try {
    if (-not (Test-Path -LiteralPath "database/migrations/$migration" -PathType Leaf)) {
        throw 'Arquivo da migração 003 ausente.'
    }

    Write-Host 'Verificando o Docker, o Compose e o volume existente...'
    Invoke-DockerStep 'Motor Docker indisponível. Abra o Docker Desktop e confira o acesso.' @('info')
    Invoke-DockerStep 'Docker Compose indisponível.' @('compose', 'version')
    Invoke-DockerStep 'Volume portfolio-helpdesk_mysql_data indisponível. Confira o contexto do Docker.' @(
        'volume', 'inspect', 'portfolio-helpdesk_mysql_data'
    )

    Write-Host 'Parando a API...'
    Invoke-DockerStep 'Falha ao parar a API. Migração interrompida.' ($compose + @('stop', 'api'))

    Write-Host 'Iniciando o MySQL e aguardando o estado saudável...'
    Invoke-DockerStep 'O MySQL não ficou saudável. Confira o serviço local antes de tentar novamente.' (
        $compose + @('up', '-d', '--no-recreate', '--wait', '--wait-timeout', '120', 'mysql')
    )

    Write-Host 'Aplicando a migração 003 com verificação da identidade TLS...'
    # O Compose monta as migrações no contêiner. A senha fica no ambiente
    # do cliente MySQL. O comentário final absorve o CRLF enviado pelo PowerShell.
    $mysqlCommand = 'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql --protocol=TCP --host=localhost --ssl-mode=VERIFY_IDENTITY --ssl-ca=/run/helpdesk-tls/ca.pem --user="$MYSQL_USER" --database="$MYSQL_DATABASE" < /docker-entrypoint-initdb.d/' + $migration
    Invoke-DockerStep 'Falha ao aplicar a migração 003. A API permanece parada.' (
        $compose + @('exec', '-T', 'mysql', 'sh', '-s')
    ) -StandardInput ($mysqlCommand + "`n#")

    Write-Host 'Subindo a API e o front-end...'
    Invoke-DockerStep 'Migração aplicada, mas houve falha ao subir a API e o front-end.' (
        $compose + @('up', '-d', '--build', '--no-deps', 'api', 'web')
    )

    Write-Host 'Aguardando o health check da API...'
    $deadline = [DateTime]::UtcNow.AddSeconds(30)
    do {
        $health = $null
        try {
            $health = Invoke-RestMethod -Uri 'http://127.0.0.1:3002/api/health' -TimeoutSec 3
        } catch {
            # A API pode ainda estar iniciando.
        }
        if ($health.status -eq $true) {
            Write-Host 'Migração 003 aplicada. A API e o banco responderam ao health check.'
            return
        }
        Start-Sleep -Seconds 1
    } while ([DateTime]::UtcNow -lt $deadline)

    throw 'Migração aplicada, mas o health check da API não confirmou a conexão com o banco.'
} finally {
    Pop-Location
}
