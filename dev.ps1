# Jalankan Backend (Go :8080) + Frontend (Vite :5173) dalam 1 perintah
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

# Load .env di root jika ada
$envFile = Join-Path $root ".env"
if (Test-Path $envFile) {
  Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if (-not $line -or $line.StartsWith("#")) { return }
    $eq = $line.IndexOf("=")
    if ($eq -gt 0) {
      $key = $line.Substring(0, $eq).Trim()
      $val = $line.Substring($eq + 1).Trim().Trim('"').Trim("'")
      [Environment]::SetEnvironmentVariable($key, $val, "Process")
    }
  }
}

$backendProc = $null
try {
  $conns = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
  if ($conns) {
    foreach ($c in $conns) {
      $proc = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
      if ($proc -and ($proc.ProcessName -eq "excode-backend" -or $proc.ProcessName -eq "server")) {
        Write-Host "[INFO] Menghentikan Backend Go versi lama (PID $($proc.Id)) agar memakai kode terbaru..." -ForegroundColor Yellow
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 400
      }
    }
  }
} catch {}

try {
  $stillBusy = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
  if ($stillBusy) {
    Write-Host "[INFO] Port 8080 sedang dipakai proses lain; menggunakan proses aktif." -ForegroundColor Yellow
  } else {
    Write-Host "[BACKEND] Menjalankan Backend Go di http://localhost:8080 ..." -ForegroundColor Cyan
    $backendProc = Start-Process -FilePath "go" -ArgumentList "run", "." -WorkingDirectory (Join-Path $root "backend") -NoNewWindow -PassThru
  }

  Write-Host "[FRONTEND] Menjalankan Frontend Vite di http://localhost:5173 ..." -ForegroundColor Green
  Write-Host "[WEB] Buka di browser: http://localhost:5173" -ForegroundColor White
  Push-Location (Join-Path $root "frontend")
  try {
    npm run dev
  } finally {
    Pop-Location
  }
} finally {
  if ($backendProc -and -not $backendProc.HasExited) {
    Write-Host "`n[STOP] Menghentikan Backend Go..." -ForegroundColor Yellow
    Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
  }
}
