$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$PhpExe = (Get-Command php -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1)
if (-not $PhpExe) {
    $PhpExe = "C:\xampp\php\php.exe"
}

if (-not (Test-Path $PhpExe)) {
    Write-Error "PHP nao encontrado. Instale o PHP ou ajuste o caminho em start-dev.ps1."
    exit 1
}

Write-Host "Iniciando Backend Node.js em http://localhost:3001 ..." -ForegroundColor Green
$BackendProc = Start-Process -FilePath "node" -ArgumentList "src/server.js" -WorkingDirectory "$Root\backend" -PassThru -NoNewWindow

Write-Host "Iniciando Frontend PHP em http://localhost:8000 ..." -ForegroundColor Cyan
Write-Host "Pressione Ctrl+C para encerrar ambos os servidores." -ForegroundColor Yellow

try {
    & $PhpExe -S localhost:8000 -t "$Root\frontend\public" "$Root\frontend\public\index.php"
}
finally {
    if ($BackendProc -and -not $BackendProc.HasExited) {
        Stop-Process -Id $BackendProc.Id -Force
    }
}
