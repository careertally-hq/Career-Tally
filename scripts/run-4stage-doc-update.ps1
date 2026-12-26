<#
.SYNOPSIS
  Bundles git diff, demo manifest, and impacted docs into .tmp/4stage-doc-update-prompt.md
  for the Career Tally 4-stage documentation & audit pipeline.
#>
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

New-Item -ItemType Directory -Force -Path ".tmp" | Out-Null
$outFile = ".tmp/4stage-doc-update-prompt.md"

$gitSha = (git rev-parse --short HEAD).Trim()
$diffStat = (git diff --stat) -join "`n"
$diffFull = (git diff --no-color) -join "`n"
if ($diffFull.Length -gt 24000) {
    $diffFull = $diffFull.Substring(0, 24000) + "`n... [truncated]"
}

$manifestPath = "docs/assets/demos/manifest.json"
$manifestContent = if (Test-Path $manifestPath) {
    Get-Content $manifestPath -Raw
} else {
    "{ `"missing`": true }"
}

$requiredManuals = @(
    "docs/README.md",
    "docs/API_CONTRACT.md",
    "docs/architecture/BLUEPRINT_AND_ROADMAP.md",
    "docs/manuals/01-end-user-quickstart.md",
    "docs/manuals/02-end-user-applications-and-packets.md",
    "docs/manuals/03-unraid-operator-deployment.md",
    "docs/manuals/04-unraid-operator-ai-and-nodered.md",
    "docs/manuals/05-saas-admin-multi-tenant-rls.md",
    "docs/manuals/06-saas-admin-billing-and-gateways.md",
    "docs/manuals/07-mcp-and-automation-reference.md"
)
$missingManuals = $requiredManuals | Where-Object { -not (Test-Path $_) }
$manualStatus = if ($missingManuals.Count -eq 0) {
    "PASS ($($requiredManuals.Count)/$($requiredManuals.Count) present)"
} else {
    "FAIL (missing: $($missingManuals -join ', '))"
}

$docFiles = Get-ChildItem -Path "docs" -Recurse -Include "*.mdx","*.md" -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty FullName |
    ForEach-Object { $_.Substring($repoRoot.Length + 1).Replace("\", "/") } |
    Sort-Object

$sb = [System.Text.StringBuilder]::new()
[void]$sb.AppendLine("# Career Tally 4-Stage Documentation Update & Audit Packet")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("- **Git SHA:** ``$gitSha``")
[void]$sb.AppendLine("- **Generated:** $(Get-Date -Format 'yyyy-MM-ddTHH:mm:ssK')")
[void]$sb.AppendLine("- **7-Volume Manual Suite Check:** ``$manualStatus``")
[void]$sb.AppendLine("- **Non-Negotiable Invariants:** ``No Source, No Print``, ``Human Gate Active`` (HTTP 422 server-side enforcement; never auto-submit), zero PII, zero private IPs, zero hardcoded credentials.")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Pipeline Stages")
[void]$sb.AppendLine("1. **Stage 1 — Inventory & Diff Mapping:** Map code/UI/demo changes to impacted ``docs/`` files and ``README.md``.")
[void]$sb.AppendLine("2. **Stage 2 — Draft Updates:** Draft concise, source-grounded updates embedding the Product Demos (Docker UI) artifacts.")
[void]$sb.AppendLine("3. **Stage 3 — Invariant & Hygiene Audit:** Verify ``No Source, No Print``, ``Human Gate Active`` (HTTP 422), zero PII, zero private IPs, zero hardcoded credentials.")
[void]$sb.AppendLine("4. **Stage 4 — Release Gate:** Return ``PASS (Ready to Use)`` or ``FAIL`` with exact findings before modifying ``docs/`` or ``README.md``.")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Demo Manifest (``docs/assets/demos/manifest.json``)")
[void]$sb.AppendLine('```json')
[void]$sb.AppendLine($manifestContent.Trim())
[void]$sb.AppendLine('```')
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Impacted Docs Files")
foreach ($df in $docFiles) {
    [void]$sb.AppendLine("- ``$df``")
}
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Git Diff Stat")
[void]$sb.AppendLine('```text')
[void]$sb.AppendLine($(if ($diffStat) { $diffStat } else { "(no unstaged diff on tracked files)" }))
[void]$sb.AppendLine('```')
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Git Diff Preview")
[void]$sb.AppendLine('```diff')
[void]$sb.AppendLine($(if ($diffFull) { $diffFull } else { "(empty)" }))
[void]$sb.AppendLine('```')

Set-Content -Path $outFile -Value $sb.ToString() -Encoding UTF8
Write-Output "WROTE_PROMPT=$outFile ($( (Get-Item $outFile).Length ) bytes)"
