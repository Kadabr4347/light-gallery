param(
    [switch]$SkipZip
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Ошибка: Node.js не найден. Установите его с https://nodejs.org" -ForegroundColor Red
    exit 1
}

Write-Host "[1/4] Проверка синтаксиса light-gallery.js..."
node --check light-gallery.js
if ($LASTEXITCODE -ne 0) {
    Write-Host "Ошибка: синтаксические ошибки в light-gallery.js" -ForegroundColor Red
    exit 1
}

Write-Host "[2/4] Минификация light-gallery.js..."
npx --yes esbuild light-gallery.js --minify --outfile=dist/light-gallery.min.js
if ($LASTEXITCODE -ne 0) {
    Write-Host "Ошибка: минификация JS не удалась" -ForegroundColor Red
    exit 1
}

Write-Host "[3/4] Минификация light-gallery.css..."
npx --yes esbuild light-gallery.css --minify --outfile=dist/light-gallery.min.css
if ($LASTEXITCODE -ne 0) {
    Write-Host "Ошибка: минификация CSS не удалась" -ForegroundColor Red
    exit 1
}

if (-not $SkipZip) {
    Write-Host "[4/4] Упаковка dist/light-gallery.zip..."
    if (Test-Path -LiteralPath "dist\light-gallery.zip") {
        Remove-Item -LiteralPath "dist\light-gallery.zip" -Force
    }
    Compress-Archive -Path "dist\light-gallery.min.css", "dist\light-gallery.min.js" -DestinationPath "dist\light-gallery.zip"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Ошибка: не удалось создать архив" -ForegroundColor Red
        exit 1
    }
}
else {
    Write-Host "[4/4] Архив пропущен (-SkipZip)"
}

Write-Host ""
Write-Host "Сборка успешно завершена. Содержимое dist/:" -ForegroundColor Green
Get-ChildItem -LiteralPath "dist" | ForEach-Object {
    Write-Host ("  {0} ({1:N0} байт)" -f $_.Name, $_.Length)
}
