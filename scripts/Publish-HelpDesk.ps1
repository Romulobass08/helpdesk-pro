#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('Backend','Frontend')][string]$Etapa,
    [Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{40}$')][string]$Commit,
    [Parameter(Mandatory)][ValidatePattern('^https://[a-z0-9-]+\.onrender\.com$')][string]$OrigemApi,
    [Parameter(Mandatory)][ValidatePattern('^https://[a-z0-9.-]+$')][string]$OrigemWeb,
    [ValidatePattern('^srv-[a-z0-9]+$')][string]$ServicoRender,
    [ValidatePattern('^prj_[A-Za-z0-9]+$')][string]$ProjetoVercel,
    [switch]$ConfirmarProducao
)

$ErrorActionPreference = 'Stop'
if (-not $ConfirmarProducao) { throw 'Publicacao exige -ConfirmarProducao.' }
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $head = git rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or $head -cne $Commit) { throw 'Confira o commit local.' }
    $gitState = git status --porcelain --untracked-files=all
    if ($LASTEXITCODE -ne 0 -or $gitState) { throw 'Revise a arvore do Git antes de publicar.' }
    if ($Etapa -eq 'Frontend') {
        $link = Get-Content -LiteralPath '.vercel/project.json' -Raw | ConvertFrom-Json
        $config = Get-Content -LiteralPath 'vercel.json' -Raw | ConvertFrom-Json
        if (-not $ProjetoVercel -or $link.projectId -cne $ProjetoVercel `
            -or $config.rewrites[0].destination -cne "$OrigemApi/api/:path*" `
            -or $env:VITE_SOCKET_ORIGIN -cne $OrigemApi) { throw 'Confira o vinculo, o rewrite e VITE_SOCKET_ORIGIN antes de publicar.' }
        & "$PSScriptRoot/Test-Publication.ps1" -Etapa Backend -OrigemApi $OrigemApi -OrigemWeb $OrigemWeb
        & "$PSScriptRoot/Test-Publication.ps1" -Etapa InspecionarUpload
        if ((Read-Host 'Confira a lista acima e digite PUBLICAR para enviar') -cne 'PUBLICAR') { throw 'Publicacao cancelada.' }
        vercel deploy --prod
        if ($LASTEXITCODE -ne 0) { throw 'Falha na publicacao da Vercel.' }
        & "$PSScriptRoot/Test-Publication.ps1" -Etapa Frontend -OrigemWeb $OrigemWeb
        return
    }

    if (-not $ServicoRender) { throw 'Informe o ID do servico Render existente.' }
    $branchPublicacao = 'master'
    $remote = git remote get-url origin
    if ($LASTEXITCODE -ne 0 -or $remote -cnotmatch '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$') {
        throw 'Configure o remoto HTTPS oficial do projeto.'
    }
    $remoteHead = git ls-remote --exit-code origin "refs/heads/$branchPublicacao"
    if ($LASTEXITCODE -ne 0 -or ($remoteHead -split '\s+')[0] -cne $Commit) {
        throw "O SHA precisa estar na branch remota $branchPublicacao."
    }
    $token = Read-Host 'Chave da API do Render' -AsSecureString
    $headers = @{ Authorization = 'Bearer ' + [Net.NetworkCredential]::new('', $token).Password }
    $url = "https://api.render.com/v1/services/$ServicoRender"
    try {
        $service = Invoke-RestMethod $url -Headers $headers -TimeoutSec 30 -MaximumRedirection 0
        if (($service.repo -creplace '\.git$','') -cne ($remote -creplace '\.git$','') `
            -or $service.serviceDetails.url -cne $OrigemApi -or $service.serviceDetails.plan -cne 'free' `
            -or $service.branch -cne $branchPublicacao -or $service.type -cne 'web_service' `
            -or ($service.autoDeployTrigger -cne 'off' -and ($service.autoDeployTrigger -or $service.autoDeploy -cne 'no'))) {
            throw 'Destino Render diferente do esperado ou deploy automatico ativo.'
        }
        $deploy = Invoke-RestMethod "$url/deploys" -Method Post -Headers $headers -ContentType 'application/json' `
            -Body (@{commitId=$Commit} | ConvertTo-Json -Compress) -TimeoutSec 30 -MaximumRedirection 0
        if ($deploy.id -cnotmatch '^dep-[a-z0-9]+$') { throw 'Deploy sem ID confirmado.' }
        $deadline = [DateTime]::UtcNow.AddMinutes(20)
        do {
            $current = Invoke-RestMethod "$url/deploys/$($deploy.id)" -Headers $headers -TimeoutSec 30 -MaximumRedirection 0
            if ($current.status -ceq 'live' -and $current.commit.id -ceq $Commit) {
                & "$PSScriptRoot/Test-Publication.ps1" -Etapa Backend -OrigemApi $OrigemApi -OrigemWeb $OrigemWeb
                return
            }
            if ($current.status -notin @('created','queued','build_in_progress','pre_deploy_in_progress','update_in_progress')) {
                throw 'Deploy terminou sem confirmar o SHA esperado.'
            }
            Start-Sleep -Seconds 10
        } while ([DateTime]::UtcNow -lt $deadline)
        throw 'Tempo limite do deploy.'
    } catch { throw 'Publicacao Render nao confirmada. Consulte o painel do servico antes de repetir.' }
    finally { $headers.Clear(); $token.Dispose() }
} finally { Pop-Location }
