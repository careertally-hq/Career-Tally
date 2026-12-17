[CmdletBinding()]
param(
    [ValidateSet("private", "public")]
    [string]$Mode = "public",

    [ValidateSet("nodered", "n8n")]
    [string]$Runtime = "nodered",

    [ValidateSet("gemini", "claude", "antigravity", "hermes", "ollama")]
    [string]$Ai = "gemini",

    [switch]$DryRun,
    [switch]$SkipStart
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot

Write-Output "=== CareerTally Windows / WSL2 Bootstrap ==="
Write-Output "Repo Root : $RepoRoot"
Write-Output "Mode      : $Mode"
Write-Output "Runtime   : $Runtime"
Write-Output "AI Client : $Ai"
Write-Output "Dry Run   : $($DryRun.IsPresent)"

if ($DryRun) {
    Write-Output "[DRY-RUN] Would verify git, docker, and docker compose v2."
    Write-Output "[DRY-RUN] Would scaffold $RepoRoot\.env from .env.example if absent."
    Write-Output "[DRY-RUN] Would run: docker compose --profile $Runtime up -d"
    Write-Output "[DRY-RUN] Would verify MCP proxy health at http://127.0.0.1:8787/health."
    return
}

foreach ($tool in @("git", "docker")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "Required tool '$tool' is not installed or not in PATH."
    }
}

& docker compose version | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose v2 plugin is required ('docker compose version' failed)."
}

$EnvFile = Join-Path $RepoRoot ".env"
$EnvExample = Join-Path $RepoRoot ".env.example"
if (-not (Test-Path $EnvFile) -and (Test-Path $EnvExample)) {
    Copy-Item -Path $EnvExample -Destination $EnvFile
    Write-Output "[INFO] Created .env from .env.example. Update placeholder secrets before production use."
}

if ($SkipStart) {
    Write-Output "[INFO] -SkipStart enabled; skipping container startup."
    return
}

Push-Location $RepoRoot
try {
    & docker compose --profile $Runtime up -d
    if ($LASTEXITCODE -ne 0) {
        throw "docker compose --profile $Runtime up -d failed with exit code $LASTEXITCODE."
    }
} finally {
    Pop-Location
}

Write-Output "[PASS] CareerTally stack started with profile '$Runtime'."
