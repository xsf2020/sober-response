# Sober Copilot — Vendor Library Download Script (PowerShell)
# Downloads KaTeX and ECharts for offline bundling.

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$LibDir = Join-Path (Split-Path -Parent $ScriptDir) "lib"

Write-Host "=== Sober Copilot: Vendor Setup ===" -ForegroundColor Cyan
Write-Host "Target: $LibDir" -ForegroundColor Gray
Write-Host ""

# Create lib dir if needed
if (-not (Test-Path $LibDir)) {
    New-Item -ItemType Directory -Path $LibDir -Force | Out-Null
}

# --- KaTeX ---
$KATEX_VERSION = "0.16.9"
Write-Host "[1/3] Downloading KaTeX v$KATEX_VERSION..." -ForegroundColor Yellow

$katexJs = Join-Path $LibDir "katex.min.js"
Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/npm/katex@$KATEX_VERSION/dist/katex.min.js" -OutFile $katexJs
Write-Host "  OK katex.min.js" -ForegroundColor Green

$katexCss = Join-Path $LibDir "katex.min.css"
Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/npm/katex@$KATEX_VERSION/dist/katex.min.css" -OutFile $katexCss
Write-Host "  OK katex.min.css" -ForegroundColor Green

# --- ECharts ---
$ECHARTS_VERSION = "5.5.0"
Write-Host "[2/3] Downloading ECharts v$ECHARTS_VERSION..." -ForegroundColor Yellow

$echartsJs = Join-Path $LibDir "echarts.min.js"
Invoke-WebRequest -Uri "https://cdn.jsdelivr.net/npm/echarts@$ECHARTS_VERSION/dist/echarts.min.js" -OutFile $echartsJs
Write-Host "  OK echarts.min.js" -ForegroundColor Green

# --- Icons ---
Write-Host "[3/3] Icons note..." -ForegroundColor Yellow
$iconsDir = Join-Path (Split-Path -Parent $ScriptDir) "icons"
Write-Host "  Icon SVG template is at: $iconsDir\icon.svg" -ForegroundColor Gray
Write-Host "  Replace icon16.png / icon48.png / icon128.png with actual PNGs." -ForegroundColor Gray

Write-Host ""
Write-Host "=== Setup Complete ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor White
Write-Host "  1. Add icon PNG files to icons\" -ForegroundColor Gray
Write-Host "  2. Go to chrome://extensions" -ForegroundColor Gray
Write-Host "  3. Enable 'Developer mode'" -ForegroundColor Gray
Write-Host "  4. Click 'Load unpacked' and select this folder" -ForegroundColor Gray
Write-Host ""
