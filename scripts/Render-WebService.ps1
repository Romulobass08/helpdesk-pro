#Requires -Version 5.1

function Get-RenderServices {
    param([Parameter(Mandatory)][hashtable]$Headers)

    $listUrl = 'https://api.render.com/v1/services?includePreviews=false&limit=100'
    $cursor = $null
    $seenCursors = @{}
    do {
        $pageUrl = $listUrl
        if ($cursor) { $pageUrl += '&cursor=' + [uri]::EscapeDataString($cursor) }
        $result = Invoke-RestMethod $pageUrl -Headers $Headers -TimeoutSec 30 -MaximumRedirection 0
        $page = @($result | Where-Object { $null -ne $_ })
        $cursor = $null
        foreach ($entry in $page) {
            if (-not $entry.service -or -not $entry.cursor) { throw 'Resposta da lista Render invalida.' }
            $entry.service
        }
        if ($page.Count -eq 100) {
            $cursor = $page[-1].cursor
            if ($seenCursors.ContainsKey($cursor)) { throw 'Paginacao Render incompleta.' }
            $seenCursors[$cursor] = $true
        }
    } while ($cursor)
}

function Find-RenderRepositoryService {
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Services,
        [Parameter(Mandatory)][string]$Repository
    )

    $canonicalRepo = $Repository.TrimEnd('/') -replace '\.git$', ''
    $matchesByRepo = @($Services | Where-Object {
        $_.repo -and (($_.repo.TrimEnd('/') -replace '\.git$', '') -ieq $canonicalRepo)
    })
    if ($matchesByRepo.Count -gt 1) {
        throw ('Mais de um servico Render vinculado ao repositorio. IDs: ' + ($matchesByRepo.id -join ', '))
    }
    if ($matchesByRepo.Count -eq 1) { $matchesByRepo[0] }
}

function New-RenderFreeWebService {
    param(
        [Parameter(Mandatory)][hashtable]$Headers,
        [Parameter(Mandatory)][ValidatePattern('^https://github\.com/[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+$')][string]$Repository,
        [Parameter(Mandatory)][ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9_./-]*$')][string]$Branch,
        [Parameter(Mandatory)][ValidatePattern('^(tea|usr)-[a-z0-9]+$')][string]$WorkspaceId,
        [Parameter(Mandatory)][ValidatePattern('^[a-z0-9][a-z0-9-]*$')][string]$Name,
        [Parameter(Mandatory)][System.Collections.IDictionary]$EnvironmentVariables,
        [object[]]$SecretFiles = @(),
        [switch]$ConfirmarCriacao
    )

    if (-not $ConfirmarCriacao) { throw 'Criacao exige confirmacao explicita.' }
    # Reconsulte depois da confirmacao para proteger reexecucoes e provisionamentos concorrentes.
    $services = @(Get-RenderServices -Headers $Headers)
    if (Find-RenderRepositoryService -Services $services -Repository $Repository) {
        throw 'Um servico para o repositorio apareceu no Render. Repita o fluxo para reutiliza-lo.'
    }
    if ($services | Where-Object { $_.ownerId -ceq $WorkspaceId -and $_.name -ceq $Name }) {
        throw 'Ja existe um servico com esse nome no workspace. Confira o painel Render.'
    }

    $body = @{
        type = 'web_service'; name = $Name; ownerId = $WorkspaceId
        repo = $Repository; branch = $Branch; autoDeployTrigger = 'off'
        envVars = @($EnvironmentVariables.GetEnumerator() | ForEach-Object { @{ key = $_.Key; value = $_.Value } })
        secretFiles = $SecretFiles
        serviceDetails = @{
            runtime = 'node'; plan = 'free'; region = 'oregon'; healthCheckPath = '/api/health'
            envSpecificDetails = @{
                buildCommand = 'npm ci --include=dev && npm run build:api'
                startCommand = 'APP_ORIGIN="$RENDER_EXTERNAL_URL" npm start'
            }
        }
    }
    try {
        Invoke-RestMethod 'https://api.render.com/v1/services' -Method Post -Headers $Headers -ContentType 'application/json' -Body ($body | ConvertTo-Json -Depth 8 -Compress) -TimeoutSec 30 -MaximumRedirection 0
    } finally {
        foreach ($variable in $body.envVars) { $variable.Clear() }
        $body.Clear()
    }
}
