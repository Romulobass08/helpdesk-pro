#Requires -Version 5.1

function Invoke-RenderApi {
    param(
        [Parameter(Mandatory)][ValidateSet('Get','Post','Put')][string]$Method,
        [Parameter(Mandatory)][uri]$Uri,
        [Parameter(Mandatory)][hashtable]$Headers,
        [Parameter(Mandatory)][string]$Operation,
        [object]$Body,
        [string[]]$SensitiveValues = @()
    )

    if ($Uri.Scheme -cne 'https' -or $Uri.Authority -cne 'api.render.com') {
        throw 'Destino da API Render invalido.'
    }
    try {
        $request = @{Method=$Method; Uri=$Uri; Headers=$Headers; TimeoutSec=30; MaximumRedirection=0; ErrorAction='Stop'}
        if ($null -ne $Body) {
            $request.ContentType = 'application/json'
            $request.Body = $Body | ConvertTo-Json -Depth 8 -Compress
        }
        Invoke-RestMethod @request
    } catch {
        $response = $_.Exception.Response
        if (-not $response) { throw "$Operation falhou antes de receber uma resposta HTTP do Render." }
        $status = [int]$response.StatusCode
        $raw = $_.ErrorDetails.Message
        if (-not $raw) {
            try {
                if ($response -is [Net.HttpWebResponse]) {
                    $stream = $response.GetResponseStream()
                    if ($stream) {
                        $reader = [IO.StreamReader]::new($stream)
                        try { $raw = $reader.ReadToEnd() } finally { $reader.Dispose() }
                    }
                } elseif ($response.Content) {
                    $raw = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
                }
            } catch { $raw = $null }
        }
        $payload = $null
        if ($raw) {
            try { $payload = ConvertFrom-Json -InputObject $raw -ErrorAction Stop } catch { $payload = $null }
        }
        $details = @()
        if ($payload.code -is [string] -and $payload.code -cmatch '^[a-z][a-z0-9_]{0,79}$') { $details += $payload.code }
        if ($payload.message -is [string]) { $details += $payload.message }
        $message = $details -join ' - '
        $token = $Headers.Authorization -replace '^Bearer\s+', ''
        foreach ($secret in @($token) + $SensitiveValues) {
            if (-not $secret) { continue }
            $escaped = ConvertTo-Json -InputObject $secret -Compress
            foreach ($form in @($secret, [uri]::EscapeDataString($secret), $escaped.Trim('"'))) {
                if ($form) { $message = $message.Replace($form, '[oculto]') }
            }
        }
        $message = $message -replace '(?i)\bBearer\s+\S+', 'Bearer [oculto]' -replace '[\p{Cc}\p{Cf}]+', ' '
        if ($message.Length -gt 500) { $message = $message.Substring(0, 500) + '...' }
        if (-not $message) { $message = 'A resposta nao trouxe uma mensagem JSON utilizavel.' }
        throw "$Operation falhou (HTTP $status). $message"
    }
}

function Get-RenderServices {
    param(
        [Parameter(Mandatory)][hashtable]$Headers,
        [ValidatePattern('^(tea|usr)-[a-z0-9]+$')][string]$WorkspaceId
    )

    $listUrl = 'https://api.render.com/v1/services?includePreviews=false&limit=100'
    if ($WorkspaceId) { $listUrl += "&ownerId=$WorkspaceId" }
    $cursor = $null
    $seenCursors = @{}
    do {
        $pageUrl = $listUrl
        if ($cursor) { $pageUrl += '&cursor=' + [uri]::EscapeDataString($cursor) }
        $result = Invoke-RenderApi -Method Get -Uri $pageUrl -Headers $Headers -Operation 'Listar servicos Render'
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
        [switch]$ConfirmarCriacao
    )

    if (-not $ConfirmarCriacao) { throw 'Criacao exige confirmacao explicita.' }
    # Reconsulte depois da confirmacao para proteger reexecucoes e provisionamentos concorrentes.
    $services = @(Get-RenderServices -Headers $Headers -WorkspaceId $WorkspaceId)
    if (Find-RenderRepositoryService -Services $services -Repository $Repository) {
        throw 'Um servico para o repositorio apareceu no Render. Repita o fluxo para reutiliza-lo.'
    }
    $sameName = @($services | Where-Object { $_.name -ceq $Name })
    if ($sameName.Count) {
        throw ("Ja existe um servico com esse nome no workspace. IDs: " + ($sameName.id -join ", "))
    }

    $body = @{
        type = 'web_service'; name = $Name; ownerId = $WorkspaceId
        repo = $Repository; branch = $Branch; autoDeployTrigger = 'off'
        envVars = @($EnvironmentVariables.GetEnumerator() | ForEach-Object { @{ key = $_.Key; value = $_.Value } })
        serviceDetails = @{
            runtime = 'node'; plan = 'free'; region = 'oregon'; healthCheckPath = '/api/health'
            envSpecificDetails = @{
                buildCommand = 'npm ci --include=dev && npm run build:api'
                startCommand = 'npm start'
            }
        }
    }
    try {
        Invoke-RenderApi -Method Post -Uri 'https://api.render.com/v1/services' -Headers $Headers -Operation 'Criar Web Service Render' -Body $body -SensitiveValues @($EnvironmentVariables.Values)
    } finally {
        foreach ($variable in $body.envVars) { $variable.Clear() }
        $body.Clear()
    }
}
