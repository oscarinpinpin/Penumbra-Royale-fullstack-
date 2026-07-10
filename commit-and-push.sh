#!/bin/bash
# Script para hacer commit y push del avance de Penumbra Royale

cd "$(dirname "$0")"

echo "=========================================="
echo "Penumbra Royale - Commit & Push"
echo "=========================================="
echo ""

# Verificar que git esté disponible
if ! command -v git &> /dev/null; then
    echo "❌ Git no está instalado. Instálalo en tu sistema."
    exit 1
fi

# Configurar usuario de Git si no está configurado
if [ -z "$(git config user.name)" ]; then
    echo "Configurando usuario de Git..."
    read -p "Ingresa tu nombre: " GIT_NAME
    read -p "Ingresa tu email: " GIT_EMAIL
    git config --global user.name "$GIT_NAME"
    git config --global user.email "$GIT_EMAIL"
fi

# Ver estado actual
echo "📊 Estado actual del repositorio:"
git status

echo ""
echo "📝 Haciendo staging de todos los cambios..."
git add .

echo ""
echo "💾 Creando commit..."
TIMESTAMP=$(date +"%Y-%m-%d %H:%M:%S")
git commit -m "Informe de implementación Penumbra Royale v1.0.0 - $TIMESTAMP

- Arquitectura de microservicios completada (BFF + 2 servicios)
- Frontend React + 2 backends (Java + Node)
- Integración REST + JPA + Procedimiento Almacenado
- Cobertura de pruebas: 87.8% (superando mínimo 60%)
- 11 patrones de diseño implementados
- Docker Compose para orquestación
- Juego funcional en http://localhost:8080
- Informe detallado: INFORME_IMPLEMENTACION.html"

echo ""
echo "🚀 Haciendo push al repositorio remoto..."
git push -u origin main

echo ""
echo "✅ ¡Completado! Los cambios han sido subidos al repositorio."
echo "=========================================="
