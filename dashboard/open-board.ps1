param(
    [string] $Project = (Get-Location).Path,
    [switch] $NoBrowser
)

$ErrorActionPreference = 'Stop'
$projectPath = (Resolve-Path -LiteralPath $Project).Path
$runtimePath = Join-Path $projectPath '.swarm'
$sessionPath = Join-Path $runtimePath 'board-server.json'
New-Item -ItemType Directory -Path $runtimePath -Force | Out-Null

$serverPath = Join-Path $PSScriptRoot 'server.mjs'
$build = (@('server.mjs', 'board.mjs', 'index.html') | ForEach-Object {
    (Get-FileHash -LiteralPath (Join-Path $PSScriptRoot $_)).Hash
}) -join ':'

$boardUrl = $null
$previous = $null
if (Test-Path -LiteralPath $sessionPath) {
    try {
        $session = Get-Content -LiteralPath $sessionPath -Raw | ConvertFrom-Json
        $running = Get-Process -Id $session.processId
        if ($running.ProcessName -eq 'node' -and
            $running.StartTime.ToUniversalTime().Ticks.ToString() -eq $session.startedAt -and
            $session.url -match '^http://127\.0\.0\.1:\d+/\?view=board$') {
            if ($session.build -eq $build) { $boardUrl = $session.url }
            else { $previous = $running }
        }
    } catch {
        # A sessão anterior pode ter sido encerrada.
    }
}

if (-not $boardUrl) {
    $logPrefix = Join-Path $runtimePath ('board-' + [guid]::NewGuid().ToString('N'))
    $launch = @{
        FilePath = (Get-Command node -CommandType Application | Select-Object -First 1).Source
        ArgumentList = @(('"{0}"' -f $serverPath), '--port=0')
        WorkingDirectory = $projectPath
        WindowStyle = 'Hidden'
        PassThru = $true
        RedirectStandardOutput = "$logPrefix.out"
        RedirectStandardError = "$logPrefix.err"
    }
    $server = Start-Process @launch
    try {
        for ($attempt = 0; $attempt -lt 50; $attempt++) {
            $line = Get-Content -LiteralPath "$logPrefix.out" -TotalCount 1
            if ($line -match '^Swarm UI: (http://127\.0\.0\.1:\d+)$') {
                $boardUrl = $Matches[1] + '/?view=board'
                break
            }
            if ($server.HasExited) { break }
            Start-Sleep -Milliseconds 100
        }
        if (-not $boardUrl) {
            throw "O servidor do Board não iniciou. Consulte $logPrefix.err."
        }
        @{
            processId = $server.Id
            startedAt = $server.StartTime.ToUniversalTime().Ticks.ToString()
            url = $boardUrl
            build = $build
        } | ConvertTo-Json | Set-Content -LiteralPath $sessionPath -Encoding utf8
        if ($previous -and -not $previous.HasExited) {
            Stop-Process -InputObject $previous -ErrorAction SilentlyContinue
        }
    } catch {
        if (-not $server.HasExited) { Stop-Process -Id $server.Id }
        throw
    }
}

if (-not $NoBrowser) {
    try { Start-Process $boardUrl }
    catch { Write-Warning 'O navegador padrão não abriu. Use a URL do Board abaixo.' }
}
Write-Output $boardUrl
