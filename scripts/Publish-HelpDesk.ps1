#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('PublicarBackend','ConfigurarRender','Backend','Frontend')][string]$Etapa,
    [ValidatePattern('^[a-f0-9]{40}$')][string]$Commit,
    [ValidatePattern('^https://[a-z0-9-]+\.onrender\.com$')][string]$OrigemApi,
    [ValidatePattern('^https://[a-z0-9.-]+$')][string]$OrigemWeb,
    [ValidatePattern('^srv-[a-z0-9]+$')][string]$ServicoRender,
    [ValidatePattern('^prj_[A-Za-z0-9]+$')][string]$ProjetoVercel,
    [switch]$ConfirmarProducao,
    [switch]$ConfirmarAmbienteRender
)

$ErrorActionPreference = 'Stop'
if ($Etapa -eq 'ConfigurarRender') {
    if (-not $ConfirmarAmbienteRender) { throw 'Configuracao exige -ConfirmarAmbienteRender.' }
} elseif (-not $ConfirmarProducao) { throw 'Publicacao exige -ConfirmarProducao.' }
if (-not $OrigemWeb -and $Etapa -eq 'PublicarBackend') {
    $OrigemWeb = Read-Host 'Origem HTTPS exata do futuro frontend HelpDesk Pro, sem barra final'
}
if ($OrigemWeb -cnotmatch '^https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$') {
    throw 'Informe a origem HTTPS exata do frontend.'
}
if ($Etapa -ne 'PublicarBackend' -and -not $OrigemApi) { throw 'Informe a origem HTTPS do Render.' }
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $branchPublicacao = 'master'
    $remote = git remote get-url origin
    if ($LASTEXITCODE -ne 0 -or $remote -cnotmatch '^https://github\.com/Romulobass08/helpdesk-pro(?:\.git)?$') {
        throw 'Configure o remoto HTTPS oficial do projeto.'
    }
    $branch = git branch --show-current
    if ($LASTEXITCODE -ne 0 -or $branch -cne $branchPublicacao) { throw 'Use a branch master.' }
    if ($Etapa -ne 'ConfigurarRender') {
        $head = git rev-parse HEAD
        if ($LASTEXITCODE -ne 0 -or $head -cne $Commit) { throw 'Confira o commit local.' }
        $gitState = git status --porcelain --untracked-files=all
        if ($LASTEXITCODE -ne 0 -or $gitState) { throw 'Revise a arvore do Git antes de publicar.' }
        $remoteHead = git ls-remote --exit-code origin "refs/heads/$branchPublicacao"
        if ($LASTEXITCODE -ne 0 -or ($remoteHead -split '\s+')[0] -cne $Commit) {
            throw "O SHA precisa estar na branch remota $branchPublicacao."
        }
    }

    if ($Etapa -eq 'Frontend') {
        $link = Get-Content -LiteralPath '.vercel/project.json' -Raw | ConvertFrom-Json
        $config = Get-Content -LiteralPath 'vercel.json' -Raw | ConvertFrom-Json
        if (-not $ProjetoVercel -or $link.projectId -cne $ProjetoVercel `
            -or $config.rewrites[0].destination -cne "$OrigemApi/api/:path*" `
            -or $config.git.deploymentEnabled -ne $false -or $env:VITE_SOCKET_ORIGIN -cne $OrigemApi) { throw 'Confira o vinculo, o rewrite e VITE_SOCKET_ORIGIN antes de publicar.' }
        & "$PSScriptRoot/Test-Publication.ps1" -Etapa Backend -OrigemApi $OrigemApi -OrigemWeb $OrigemWeb
        & "$PSScriptRoot/Test-Publication.ps1" -Etapa InspecionarUpload
        if ((Read-Host 'Confirme o projeto Hobby e a lista acima. Digite PUBLICAR HOBBY') -cne 'PUBLICAR HOBBY') { throw 'Publicacao cancelada.' }
        vercel deploy --prod --build-env "VITE_SOCKET_ORIGIN=$OrigemApi"
        if ($LASTEXITCODE -ne 0) { throw 'Falha na publicacao da Vercel.' }
        & "$PSScriptRoot/Test-Publication.ps1" -Etapa Frontend -OrigemWeb $OrigemWeb
        return
    }

    if (-not $ServicoRender -and $Etapa -ne 'PublicarBackend') { throw 'Informe o ID do servico Render existente.' }
    $token = Read-Host 'Chave da API do Render' -AsSecureString
    $headers = @{ Authorization = 'Bearer ' + [Net.NetworkCredential]::new('', $token).Password }
    try {
        if (-not $ServicoRender) {
            $listUrl = 'https://api.render.com/v1/services?type=web_service&includePreviews=false&limit=100'
            $cursor = $null
            $seenCursors = @{}
            $candidates = @(do {
                $pageUrl = $listUrl
                if ($cursor) { $pageUrl += '&cursor=' + [uri]::EscapeDataString($cursor) }
                $page = @(Invoke-RestMethod $pageUrl -Headers $headers -TimeoutSec 30 -MaximumRedirection 0 |
                    ForEach-Object { $_ })
                foreach ($entry in $page) {
                    if ($entry.service -and
                        ($entry.service.repo -creplace '\.git$','') -ceq ($remote -creplace '\.git$','')) {
                        $entry.service
                    }
                }
                $cursor = $null
                if ($page.Count -eq 100) {
                    $cursor = $page[-1].cursor
                    if (-not $cursor -or $seenCursors.ContainsKey($cursor)) {
                        throw 'Paginacao Render incompleta.'
                    }
                    $seenCursors[$cursor] = $true
                }
            } while ($cursor))
            if ($candidates.Count -ne 1 -or $candidates[0].id -cnotmatch '^srv-[a-z0-9]+$') {
                throw 'O repositorio precisa corresponder a um unico Web Service existente. Confira o painel Render.'
            }
            $ServicoRender = $candidates[0].id
        }
        $url = "https://api.render.com/v1/services/$ServicoRender"
        $service = Invoke-RestMethod $url -Headers $headers -TimeoutSec 30 -MaximumRedirection 0
        if (-not $OrigemApi) { $OrigemApi = $service.serviceDetails.url }
        if ($OrigemApi -cnotmatch '^https://[a-z0-9-]+\.onrender\.com$') {
            throw 'URL publica do Render nao confirmada.'
        }
        if (($service.repo -creplace '\.git$','') -cne ($remote -creplace '\.git$','') `
            -or $service.serviceDetails.url -cne $OrigemApi -or $service.serviceDetails.plan -cne 'free' `
            -or $service.branch -cne $branchPublicacao -or $service.type -cne 'web_service' `
            -or ($service.autoDeployTrigger -cne 'off' -and ($service.autoDeployTrigger -or $service.autoDeploy -cne 'no'))) {
            throw 'Destino Render diferente do esperado ou deploy automatico ativo.'
        }
        if ($Etapa -in @('ConfigurarRender', 'PublicarBackend')) {
            Write-Host "Destino: $($service.name) ($ServicoRender), $OrigemApi | CORS: $OrigemWeb"
            if ((Read-Host 'Confira o servico Free e a cota do workspace. Digite CONFIGURAR RENDER') -cne 'CONFIGURAR RENDER') {
                throw 'Configuracao cancelada.'
            }
            $settings = Import-Clixml -LiteralPath 'secrets/helpdesk-api.clixml'
            $validation = Get-Content -LiteralPath 'secrets/helpdesk-api-validado.json' -Raw | ConvertFrom-Json
            if ($validation.Id -cne $settings.Id -or $settings.Id -cnotmatch '^[a-f0-9]{32}$' -or
                $validation.User -cnotmatch '^[A-Za-z0-9]+\.hd_api$' -or
                $settings.DbPassword -isnot [Security.SecureString] -or $settings.DbPassword.Length -ne 64 -or
                $settings.JwtSecret -isnot [Security.SecureString] -or $settings.JwtSecret.Length -ne 64) {
                throw 'Valide a conta da API com o cofre deste usuario Windows.'
            }
            $ca = Get-Content -Raw -LiteralPath 'C:/Projetos/Certificados/TiDB/isrgrootx1.pem'
            if ($ca -notmatch '\A-----BEGIN CERTIFICATE-----[\sA-Za-z0-9+/=]+-----END CERTIFICATE-----\s*\z') {
                throw 'CA TiDB invalida.'
            }
            $variables = [ordered]@{
                NODE_ENV = 'production'; NODE_VERSION = '24.21.0'; HOST = '0.0.0.0'
                APP_ORIGIN = $OrigemApi; WEB_ORIGIN = $OrigemWeb; COOKIE_SECURE = 'true'
                DB_PROFILE = 'tidb'; DB_HOST = 'gateway01.us-west-2.prod.aws.tidbcloud.com'
                DB_PORT = '4000'; DB_NAME = 'helpdesk_pro'; DB_USER = $validation.User
                DB_PASSWORD = [Net.NetworkCredential]::new('', $settings.DbPassword).Password
                DB_TLS_CA_FILE = '/etc/secrets/helpdesk-tidb-ca.pem'
                JWT_SECRET = [Net.NetworkCredential]::new('', $settings.JwtSecret).Password
            }
            $request = @{
                Method = 'Put'; Headers = $headers; ContentType = 'application/json'
                TimeoutSec = 30; MaximumRedirection = 0
                Body = @{content=$ca} | ConvertTo-Json -Compress
            }
            Invoke-RestMethod "$url/secret-files/helpdesk-tidb-ca.pem" @request | Out-Null
            foreach ($entry in $variables.GetEnumerator()) {
                $request.Body = @{value=$entry.Value} | ConvertTo-Json -Compress
                Invoke-RestMethod "$url/env-vars/$($entry.Key)" @request | Out-Null
            }
            Write-Host 'Variaveis e CA salvas no servico existente. Deploy continua em etapa separada.'
            if ($Etapa -eq 'ConfigurarRender') { return }
        }
        if ((Read-Host 'Confira o servico Free e a cota do workspace. Digite PUBLICAR RENDER') -cne 'PUBLICAR RENDER') {
            throw 'Publicacao cancelada.'
        }
        $deploy = Invoke-RestMethod "$url/deploys" -Method Post -Headers $headers -ContentType 'application/json' `
            -Body (@{commitId=$Commit} | ConvertTo-Json -Compress) -TimeoutSec 30 -MaximumRedirection 0
        if ($deploy.id -cnotmatch '^dep-[a-z0-9]+$') { throw 'Deploy sem ID confirmado.' }
        $deadline = [DateTime]::UtcNow.AddMinutes(20)
        do {
            $current = Invoke-RestMethod "$url/deploys/$($deploy.id)" -Headers $headers -TimeoutSec 30 -MaximumRedirection 0
            if ($current.status -ceq 'live' -and $current.commit.id -ceq $Commit) {
                Write-Host "Render Live: $($deploy.id) | SHA $Commit | $OrigemApi"
                & "$PSScriptRoot/Test-Publication.ps1" -Etapa Backend -OrigemApi $OrigemApi -OrigemWeb $OrigemWeb
                return
            }
            if ($current.status -notin @('created','queued','build_in_progress','pre_deploy_in_progress','update_in_progress')) {
                throw 'Deploy terminou sem confirmar o SHA esperado.'
            }
            Start-Sleep -Seconds 10
        } while ([DateTime]::UtcNow -lt $deadline)
        throw 'Tempo limite do deploy.'
    } catch {
        if ($deploy.id -cmatch '^dep-[a-z0-9]+$') { Write-Host "Deploy solicitado: $($deploy.id)" }
        $response = $_.Exception.Response
        if ($response) { throw ('Render ou API publicada retornou HTTP ' + [int]$response.StatusCode + '. Confira o painel.') }
        if ($_.Exception -is [System.Management.Automation.RuntimeException] -and $_.TargetObject -is [string]) { throw }
        throw 'Operacao Render nao confirmada. Confira o destino, o cofre validado e o estado no painel antes de repetir.'
    }
    finally {
        if ($request) { $request.Clear() }
        if ($variables) { $variables.Clear() }
        if ($settings.DbPassword -is [Security.SecureString]) { $settings.DbPassword.Dispose() }
        if ($settings.JwtSecret -is [Security.SecureString]) { $settings.JwtSecret.Dispose() }
        $headers.Clear()
        $token.Dispose()
    }
} finally { Pop-Location }
