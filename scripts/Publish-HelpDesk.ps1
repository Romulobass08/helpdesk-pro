#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('PublicarBackend','ConfigurarRender','Backend','Frontend')][string]$Etapa,
    [ValidatePattern('^[a-f0-9]{40}$')][string]$Commit,
    [ValidatePattern('^https://[a-z0-9-]+\.onrender\.com$')][string]$OrigemApi,
    [ValidatePattern('^https://[a-z0-9.-]+$')][string]$OrigemWeb,
    [ValidatePattern('^srv-[a-z0-9]+$')][string]$ServicoRender,
    [ValidatePattern('^prj_[A-Za-z0-9]+$')][string]$ProjetoVercel,
    [ValidatePattern('^(tea|usr)-[a-z0-9]+$')][string]$WorkspaceRender,
    [switch]$ConfirmarProducao,
    [switch]$ConfirmarAmbienteRender,
    [switch]$OrigemWebConfirmada
)

$ErrorActionPreference = 'Stop'
if ($Etapa -eq 'ConfigurarRender') {
    if (-not $ConfirmarAmbienteRender) { throw 'Configuracao exige -ConfirmarAmbienteRender.' }
} elseif (-not $ConfirmarProducao) { throw 'Publicacao exige -ConfirmarProducao.' }
if ($Etapa -eq 'PublicarBackend') {
    $webPlanejada = 'https://helpdesk-pro-romulobass08.vercel.app'
    if ($OrigemWeb -and $OrigemWeb -cne $webPlanejada) { throw "Use a origem aprovada $webPlanejada." }
    $OrigemWeb = $webPlanejada
}
if ($OrigemWeb -cnotmatch '^https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$') {
    throw 'Informe a origem HTTPS exata do frontend.'
}
if ($Etapa -ne 'PublicarBackend' -and -not $OrigemApi) { throw 'Informe a origem HTTPS do Render.' }
. "$PSScriptRoot/Render-WebService.ps1"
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
        $repository = $remote -replace '\.git$', ''
        $criar = $false
        if ($Etapa -eq 'PublicarBackend') {
            $services = @(Get-RenderServices -Headers $headers)
            $found = Find-RenderRepositoryService -Services $services -Repository $repository
            if ($found) {
                if ($ServicoRender -and $ServicoRender -cne $found.id) {
                    throw 'O ID informado diverge do servico vinculado ao repositorio.'
                }
                $ServicoRender = $found.id
            } else {
                if ($ServicoRender) { throw 'O ID informado nao esta vinculado ao repositorio.' }
                if ($OrigemApi) { throw 'Na criacao, deixe o Render atribuir a URL da API.' }
                $criar = $true
            }

            if (-not $OrigemWebConfirmada) {
                $webStatus = curl.exe --silent --show-error --output NUL --write-out '%{http_code}' --max-time 20 $OrigemWeb
                if ($LASTEXITCODE -ne 0 -or $webStatus -cnotmatch '^(2[0-9]{2}|404)$') {
                    throw 'A origem do frontend nao respondeu por HTTPS com um estado esperado.'
                }
                Write-Host "Origem planejada: $OrigemWeb | HTTP $webStatus"
                if ((Read-Host 'Confira no painel Vercel se a origem esta reservada para o HelpDesk Pro. Digite CONFIRMAR ORIGEM') -cne 'CONFIRMAR ORIGEM') {
                    throw 'Origem do frontend nao confirmada.'
                }
            }
        }

        if ($Etapa -in @('ConfigurarRender', 'PublicarBackend')) {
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
                WEB_ORIGIN = $OrigemWeb; COOKIE_SECURE = 'true'
                DB_PROFILE = 'tidb'; DB_HOST = 'gateway01.us-west-2.prod.aws.tidbcloud.com'
                DB_PORT = '4000'; DB_NAME = 'helpdesk_pro'; DB_USER = $validation.User
                DB_PASSWORD = [Net.NetworkCredential]::new('', $settings.DbPassword).Password
                DB_TLS_CA_FILE = '/etc/secrets/helpdesk-tidb-ca.pem'
                JWT_SECRET = [Net.NetworkCredential]::new('', $settings.JwtSecret).Password
            }
        }

        if ($criar) {
            if (-not $WorkspaceRender) {
                $WorkspaceRender = Read-Host 'ID do workspace Render autorizado (Settings)'
            }
            if ($WorkspaceRender -cnotmatch '^(tea|usr)-[a-z0-9]+$') { throw 'ID do workspace Render invalido.' }
            Write-Host "Criacao: helpdesk-pro-api | workspace $WorkspaceRender | Free | Oregon | $Commit"
            if ((Read-Host 'Confira a cota Free. A criacao pode iniciar o primeiro deploy. Digite CRIAR E PUBLICAR RENDER') -cne 'CRIAR E PUBLICAR RENDER') {
                throw 'Criacao cancelada.'
            }
            $remoteHead = git ls-remote --exit-code origin "refs/heads/$branchPublicacao"
            if ($LASTEXITCODE -ne 0 -or ($remoteHead -split '\s+')[0] -cne $Commit) {
                throw 'O SHA remoto mudou antes da criacao.'
            }
            $initialVariables = [ordered]@{}
            foreach ($entry in $variables.GetEnumerator()) { $initialVariables[$entry.Key] = $entry.Value }
            # Use o mesmo formato que o FinTrack e instale a CA dedicada depois de receber o ID.
            $initialVariables['APP_ORIGIN'] = 'https://api.example.invalid'
            $initialVariables['DB_TLS_CA_FILE'] = '/etc/ssl/certs/ca-certificates.crt'
            $result = New-RenderFreeWebService -Headers $headers -Repository $repository -Branch $branchPublicacao -WorkspaceId $WorkspaceRender -Name 'helpdesk-pro-api' -EnvironmentVariables $initialVariables -ConfirmarCriacao
            $ServicoRender = $result.service.id
            if ($result.deployId -cmatch '^dep-[a-z0-9]+$') {
                Write-Host "Deploy inicial do Render: $($result.deployId). O deploy homologado usara a CA dedicada."
            }
        }

        if ($ServicoRender -cnotmatch '^srv-[a-z0-9]+$') { throw 'ID do servico Render nao confirmado.' }
        $url = "https://api.render.com/v1/services/$ServicoRender"
        $service = Invoke-RenderApi -Method Get -Uri $url -Headers $headers -Operation 'Consultar Web Service Render'
        if (-not $OrigemApi) { $OrigemApi = $service.serviceDetails.url }
        if ($OrigemApi -cnotmatch '^https://[a-z0-9-]+\.onrender\.com$') {
            throw 'URL publica do Render nao confirmada.'
        }
        if (($service.repo.TrimEnd('/') -replace '\.git$','') -ine $repository `
            -or $service.serviceDetails.url -cne $OrigemApi -or $service.serviceDetails.plan -cne 'free' `
            -or $service.branch -cne $branchPublicacao -or $service.type -cne 'web_service' `
            -or ($WorkspaceRender -and $service.ownerId -cne $WorkspaceRender) `
            -or ($service.autoDeployTrigger -cne 'off' -and ($service.autoDeployTrigger -or $service.autoDeploy -cne 'no'))) {
            throw 'Destino Render diferente do esperado ou deploy automatico ativo.'
        }
        Write-Host "Destino: $($service.name) ($ServicoRender), $OrigemApi | CORS: $OrigemWeb"

        if ($Etapa -in @('ConfigurarRender', 'PublicarBackend')) {
            if (-not $criar -and (Read-Host 'Confira o servico Free e a cota do workspace. Digite CONFIGURAR RENDER') -cne 'CONFIGURAR RENDER') {
                throw 'Configuracao cancelada.'
            }

            $variables['APP_ORIGIN'] = $OrigemApi
            $updates = $variables
            if ($criar) {
                $updates = [ordered]@{ APP_ORIGIN=$OrigemApi; DB_TLS_CA_FILE=$variables['DB_TLS_CA_FILE'] }
            }
            $sensitiveValues = @($variables.Values) + $ca
            Invoke-RenderApi -Method Put -Uri "$url/secret-files/helpdesk-tidb-ca.pem" -Headers $headers -Operation 'Configurar CA no Render' -Body @{content=$ca} -SensitiveValues $sensitiveValues | Out-Null
            foreach ($entry in $updates.GetEnumerator()) {
                Invoke-RenderApi -Method Put -Uri "$url/env-vars/$($entry.Key)" -Headers $headers -Operation "Configurar $($entry.Key) no Render" -Body @{value=$entry.Value} -SensitiveValues $sensitiveValues | Out-Null
            }
            Write-Host 'Variaveis e CA dedicada salvas no servico.'
            if ($Etapa -eq 'ConfigurarRender') { return }
        }

        if (-not $criar -and (Read-Host 'Confira o servico Free e a cota do workspace. Digite PUBLICAR RENDER') -cne 'PUBLICAR RENDER') {
            throw 'Publicacao cancelada.'
        }
        $deploy = Invoke-RenderApi -Method Post -Uri "$url/deploys" -Headers $headers -Operation 'Solicitar deploy Render' -Body @{commitId=$Commit}
        if ($deploy.id -cnotmatch '^dep-[a-z0-9]+$') { throw 'Deploy sem ID confirmado.' }
        $deadline = [DateTime]::UtcNow.AddMinutes(20)
        do {
            $current = Invoke-RenderApi -Method Get -Uri "$url/deploys/$($deploy.id)" -Headers $headers -Operation 'Acompanhar deploy Render'
            if ($current.commit.id -and $current.commit.id -cne $Commit) {
                throw 'O Render selecionou um SHA diferente do aprovado. Confira o painel.'
            }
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
        if ($initialVariables) { $initialVariables.Clear() }
        if ($variables) { $variables.Clear() }
        if ($settings.DbPassword -is [Security.SecureString]) { $settings.DbPassword.Dispose() }
        if ($settings.JwtSecret -is [Security.SecureString]) { $settings.JwtSecret.Dispose() }
        $headers.Clear()
        $token.Dispose()
    }
} finally { Pop-Location }
