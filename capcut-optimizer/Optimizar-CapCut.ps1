# Optimizador para CapCut (Windows) - no borra tus proyectos
$ErrorActionPreference = 'SilentlyContinue'
function Titulo($t){ Write-Host "`n=== $t ===" -ForegroundColor Cyan }

Titulo "1. Estado del equipo"
$os = Get-CimInstance Win32_OperatingSystem
$ramTotal = [math]::Round($os.TotalVisibleMemorySize/1MB,1)
$ramLibre = [math]::Round($os.FreePhysicalMemory/1MB,1)
Write-Host "RAM: $ramLibre GB libres de $ramTotal GB"
Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
  Write-Host ("Disco {0} {1} GB libres de {2} GB" -f $_.DeviceID, [math]::Round($_.FreeSpace/1GB,1), [math]::Round($_.Size/1GB,1))
}
if ($ramTotal -le 8) { Write-Host "AVISO: con 8 GB o menos CapCut va a sufrir, sobre todo con 4K." -ForegroundColor Yellow }

Titulo "2. Cerrar CapCut (para poder limpiar)"
$cap = Get-Process | Where-Object { $_.Name -match 'CapCut|VE_Editor|CapCutService' }
if ($cap) {
  $r = Read-Host "CapCut esta abierto. Guarda tu trabajo. Cerrarlo ahora? (s/n)"
  if ($r -eq 's') { $cap | Stop-Process -Force; Start-Sleep 2 } else { Write-Host "Se omite la limpieza de cache." }
}

Titulo "3. Limpiar cache y logs (NO toca proyectos)"
$base = Join-Path $env:LOCALAPPDATA 'CapCut\User Data'
$carpetas = 'Cache','GPUCache','Log','Logs','Crash','Temp'
$liberado = 0
if (-not (Get-Process | Where-Object { $_.Name -match 'CapCut|VE_Editor' })) {
  foreach ($c in $carpetas) {
    $p = Join-Path $base $c
    if (Test-Path $p) {
      $tam = (Get-ChildItem $p -Recurse -File | Measure-Object Length -Sum).Sum
      Remove-Item "$p\*" -Recurse -Force
      $liberado += $tam
      Write-Host "Limpiado: $c"
    }
  }
}
Remove-Item "$env:TEMP\*" -Recurse -Force
Write-Host ("Liberado en cache de CapCut: {0} MB" -f [math]::Round($liberado/1MB,0)) -ForegroundColor Green

Titulo "4. Plan de energia: Alto rendimiento"
powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c | Out-Null
if ($LASTEXITCODE -ne 0) { powercfg /duplicatescheme 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c | Out-Null; Write-Host "Si no cambio, activalo a mano en Opciones de energia." -ForegroundColor Yellow }
else { Write-Host "Plan Alto rendimiento activado." -ForegroundColor Green }

Titulo "5. Programas que mas RAM usan (cerralos vos si no los necesitas)"
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 8 |
  ForEach-Object { "{0,-28} {1,7} MB" -f $_.ProcessName, [math]::Round($_.WorkingSet64/1MB) }

Titulo "6. Abrir CapCut con prioridad alta"
$exe = Get-ChildItem "$env:LOCALAPPDATA\CapCut\Apps" -Filter CapCut.exe -Recurse | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($exe) {
  $r = Read-Host "Abrir CapCut ahora? (s/n)"
  if ($r -eq 's') { $p = Start-Process $exe.FullName -PassThru; Start-Sleep 5; $p.PriorityClass = 'High' }
} else { Write-Host "No encontre CapCut.exe, abrilo normal." }

Write-Host "`nListo. Dentro de CapCut activa tambien: proxies / reproduccion optimizada y vista previa en 720p." -ForegroundColor Cyan
Read-Host "Enter para salir"
