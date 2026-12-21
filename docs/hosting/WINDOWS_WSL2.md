# CareerTally Hosting Guide — Windows 11 & WSL2

## Prerequisites
- **WSL2 (Ubuntu)** + **Docker Desktop** with the WSL2 backend enabled
- **PowerShell 7** (`pwsh`) and **Git for Windows** with LF line-ending hygiene (`git config --global core.autocrlf input`)

## Quickstart (PowerShell 7 or Batch)
```powershell
git clone https://github.com/careertally-hq/Career-Tally.git
cd Career-Tally
pwsh -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -Mode public -Runtime nodered -Ai antigravity -DryRun
pwsh -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -Mode public -Runtime nodered -Ai antigravity
```

Or double-click / invoke via Command Prompt:
```cmd
scripts\bootstrap.bat -Runtime n8n -DryRun
```

## Line-Ending Hygiene
This repository enforces LF endings for `.sh`, `.sql`, and YAML files via `.gitattributes` so containers running on Linux/WSL2 never fail on CRLF endings.
