param(
    [Parameter(Mandatory)] [string] $ApiProject,
    [Parameter(Mandatory)] [string] $Runtime,
    [Parameter(Mandatory)] [int] $Port,
    [Parameter(Mandatory)] [string] $Output
)

$ErrorActionPreference = 'Stop'
if (-not $env:ConnectionStrings__LedgerFlow) { throw 'Defina ConnectionStrings__LedgerFlow para o banco isolado.' }
$project = (Resolve-Path -LiteralPath $ApiProject).Path
$runtimePath = (Resolve-Path -LiteralPath $Runtime).Path
$outputPath = (New-Item -ItemType Directory -Path $Output -Force).FullName
$env:ASPNETCORE_ENVIRONMENT = 'Benchmark'
$env:LEDGERFLOW_URL = "http://127.0.0.1:$Port"

dotnet build $project --nologo
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$dll = dotnet msbuild $project -nologo -getProperty:TargetPath | Select-Object -Last 1
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $dll)) { throw 'DLL da API não localizada.' }

$server = Start-Process -FilePath $runtimePath -ArgumentList @(
    ('"{0}"' -f $dll), '--urls', $env:LEDGERFLOW_URL
) -WorkingDirectory (Split-Path -Parent $project) -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput (Join-Path $outputPath 'api.log') `
  -RedirectStandardError (Join-Path $outputPath 'api-error.log')

try {
    $ready = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        if ($server.HasExited) { break }
        try {
            $reply = Invoke-WebRequest "$env:LEDGERFLOW_URL/_benchmark/snapshot" -Headers @{
                'X-Tenant-Id' = 'benchmark-readiness'
            } -TimeoutSec 2
            if ($reply.StatusCode -eq 200) { $ready = $true; break }
        } catch {
            Start-Sleep -Milliseconds 300
        }
    }
    if (-not $ready) { throw "A API não ficou pronta. Consulte os logs em $outputPath." }
    node --test (Join-Path $PSScriptRoot 'acceptance.mjs') | Tee-Object -FilePath (Join-Path $outputPath 'acceptance.tap')
    exit $LASTEXITCODE
} finally {
    if (-not $server.HasExited) { Stop-Process -InputObject $server }
}
