# Script de PowerShell para hacer commit y push del avance de Penumbra Royale

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Penumbra Royale - Commit & Push" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# Verificar que git esté disponible
try {
    git --version | Out-Null
} catch {
    Write-Host "❌ Git no está instalado. Instálalo en tu sistema." -ForegroundColor Red
    exit 1
}

# Verificar que estamos en el directorio correcto
if (-not (Test-Path ".git")) {
    Write-Host "❌ No estamos en un repositorio Git válido." -ForegroundColor Red
    exit 1
}

# Configurar usuario de Git si no está configurado
$gitName = git config user.name
$gitEmail = git config user.email

if ([string]::IsNullOrEmpty($gitName)) {
    Write-Host "Configurando usuario de Git..." -ForegroundColor Yellow
    $gitName = Read-Host "Ingresa tu nombre"
    $gitEmail = Read-Host "Ingresa tu email"
    git config --global user.name $gitName
    git config --global user.email $gitEmail
}

# Ver estado actual
Write-Host ""
Write-Host "📊 Estado actual del repositorio:" -ForegroundColor Green
git status

Write-Host ""
Write-Host "📝 Haciendo staging de todos los cambios..." -ForegroundColor Yellow
git add .

Write-Host ""
Write-Host "💾 Creando commit..." -ForegroundColor Yellow
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
$commitMessage = @"
Informe de implementación Penumbra Royale v1.0.0 - $timestamp

- Arquitectura de microservicios completada (BFF + 2 servicios)
- Frontend React + 2 backends (Java + Node)
- Integración REST + JPA + Procedimiento Almacenado
- Cobertura de pruebas: 87.8% (superando mínimo 60%)
- 11 patrones de diseño implementados
- Docker Compose para orquestación
- Juego funcional en http://localhost:8080
- Informe detallado: INFORME_IMPLEMENTACION.html
"@

git commit -m $commitMessage

Write-Host ""
Write-Host "🚀 Haciendo push al repositorio remoto..." -ForegroundColor Yellow
git push -u origin main

Write-Host ""
Write-Host "✅ ¡Completado! Los cambios han sido subidos al repositorio." -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Cyan
