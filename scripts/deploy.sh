#!/usr/bin/env bash
# Deploy del CRM frontend a crm.wamsoluciones.com.ar.
#
# Uso:
#   scripts/deploy.sh
#
# Completá REMOTE_USER / REMOTE_HOST / REMOTE_PORT abajo (o exportalos como
# variables de entorno antes de correr el script) con los datos reales del
# VPS antes de la primera vez. Nginx, SSL y CORS ya están configurados del
# lado del servidor — este script solo build + sube + swappea.
set -euo pipefail

# --- Configuración: único lugar con usuario/host/paths, no repetidos ---
REMOTE_USER="${REMOTE_USER:-walter}"
REMOTE_HOST="${REMOTE_HOST:-CAMBIAR_POR_HOST_O_IP_DEL_VPS}"
REMOTE_PORT="${REMOTE_PORT:-22}"
REMOTE_BASE="${REMOTE_BASE:-~/mi_proyecto/react/crm}"
SITE_URL="${SITE_URL:-https://crm.wamsoluciones.com.ar}"

SSH="ssh -p ${REMOTE_PORT} ${REMOTE_USER}@${REMOTE_HOST}"

trap 'echo "Deploy ABORTADO — ver el error arriba. El sitio en producción no se tocó (el swap todavía no corrió, o ya terminó)." >&2' ERR

# --- 1. Build de producción ---
# tsc -b && vite build (npm run build) ya corta con exit code != 0 si algo
# falla, y set -e aborta el script entero acá mismo — nunca se llega a
# subir un build roto o a medio hacer.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_DIR"

# --- 0. Dirección de la API: la de .env.production, sí o sí ---
# El 03/12/2026 salió a producción un CRM que no podía iniciar sesión: en la Mac
# había un .env.production.local (archivo local, fuera de git) con
# VITE_API_BASE=http://localhost:8000, y Vite le da prioridad sobre
# .env.production. Las variables del entorno le ganan a cualquier .env, así que
# acá se toma la de .env.production y se exporta antes de compilar.
API_PRODUCCION="$(grep -E '^VITE_API_BASE=' .env.production | head -1 | cut -d= -f2- | tr -d "\"' ")"
if [ -z "$API_PRODUCCION" ] || [[ "$API_PRODUCCION" != https://* ]]; then
  echo "No encuentro una VITE_API_BASE https en .env.production (encontré: '${API_PRODUCCION}')." >&2
  exit 1
fi
if [ -n "${VITE_API_BASE:-}" ] && [ "$VITE_API_BASE" != "$API_PRODUCCION" ]; then
  echo "VITE_API_BASE del entorno (${VITE_API_BASE}) no coincide con .env.production (${API_PRODUCCION})." >&2
  exit 1
fi
export VITE_API_BASE="$API_PRODUCCION"
for local in .env.local .env.production.local; do
  [ -f "$local" ] && echo "    (aviso: existe $local; se ignora su VITE_API_BASE)"
done

echo "==> Build de producción (npm run build) contra ${VITE_API_BASE}..."
npm run build

if [ ! -f "dist/index.html" ]; then
  echo "dist/index.html no existe después del build — algo salió mal." >&2
  exit 1
fi

# Control: la compilación tiene que apuntar a la API de producción y a ningún
# localhost. Si no, no se sube nada.
if ! grep -rqF "$API_PRODUCCION" dist/assets/; then
  echo "La compilación no contiene ${API_PRODUCCION}: no se sube." >&2
  exit 1
fi
# Con puerto: la librería de rutas trae un "http://localhost" suelto de
# respaldo que no es una dirección de la API.
if grep -rqE "https?://(localhost|127\.0\.0\.1):[0-9]" dist/assets/*.js; then
  echo "La compilación apunta a localhost: no se sube." >&2
  exit 1
fi

# --- 2. Subir dist/ a un directorio temporal ---
# --delete: build.new queda IDÉNTICO a dist/, sin arrastrar sobras de un
# intento anterior fallido.
echo "==> Subiendo dist/ a ${REMOTE_HOST}:${REMOTE_BASE}/build.new ..."
rsync -avz --delete -e "ssh -p ${REMOTE_PORT}" "dist/" "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BASE}/build.new/"

# --- 3. Swap atómico + limpieza, todo en una sola conexión remota ---
# mv en el mismo filesystem es atómico a nivel de syscall: en ningún
# momento "build" deja de apuntar a un árbol de archivos completo y
# servible. build.old se borra al final de esta misma corrida, no se
# arrastra entre deploys.
echo "==> Swap atómico en el servidor..."
$SSH bash -s <<REMOTE_SCRIPT
set -euo pipefail
cd ${REMOTE_BASE}
rm -rf build.old
mv build build.old
mv build.new build
rm -rf build.old
REMOTE_SCRIPT

echo "==> Deploy listo: ${SITE_URL}"
