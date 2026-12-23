#!/usr/bin/env bash
# Publica en la app lo capturado hasta ahora y lo sube. Se llama después de cada grupo de fuentes,
# así una fuente lenta no frena a las demás.
set -u
publicar() {
  node captura/publicar.mjs --dias 21 && node captura/predicciones.mjs || return 1
  git add captura/datos noticias*.json adjudicaciones*.json predicciones*.json
  git diff --cached --quiet || git commit -qm "Captura automática $(date -u +%Y-%m-%d)${1:+ ($1)}"
}
publicar "${1:-}" || exit 1
for i in 1 2 3 4; do
  git fetch -q origin main
  if ! git merge-base --is-ancestor origin/main HEAD; then
    # Alguien subió noticias mientras corría: se parte de esa versión y se publica de nuevo encima.
    rm -rf /tmp/datos && cp -r captura/datos /tmp/datos
    git reset -q --hard origin/main
    cp -r /tmp/datos/. captura/datos/
    publicar "${1:-}" || exit 1
  fi
  git push -q origin HEAD:main && exit 0
  sleep 10
done
exit 1
