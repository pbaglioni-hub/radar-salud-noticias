#!/bin/bash
# Sube el servidor del Analizador de pliegos a Railway. Doble clic para correrlo.
cd "$(dirname "$0")"
RW="npx -y @railway/cli@latest"
echo "== Radar Salud: servidor del Analizador de pliegos =="
$RW whoami >/dev/null 2>&1 || $RW login
if [ ! -f .railway-vinculado ]; then
  echo "Creando el proyecto radar-pliegos en Railway (si pregunta el workspace, elegí el tuyo)..."
  $RW init --name radar-pliegos && touch .railway-vinculado
fi
$RW up --detach
echo
echo "Dirección pública del servidor:"
$RW domain
echo
echo "Último paso: en railway.com > proyecto radar-pliegos > Variables, cargá:"
echo "  ANTHROPIC_API_KEY  (tu clave de console.anthropic.com)"
echo "  REVENUECAT_SECRET  (RevenueCat > Project settings > API keys > clave secreta sk_...)"
echo "Después avisale a Claude la dirección de arriba."
read -n 1 -s -r -p "Tocá una tecla para cerrar"
