# Radar Salud — reglas para la tarea diaria (versión corta, 16/12/2026)

Este archivo se carga entero en cada corrida: mantenelo corto. El detalle está en `docs/` y se lee por partes, solo lo que toca hoy:
- `docs/fuentes-y-reglas.md`: fuentes por país (AR, BR, CL, MX, ES, IT, multilaterales), filtros cardiovasculares (términos, marcas, CPV), lectura de anexos técnicos, renglones/etapas/claves.
- `docs/fuentes-por-pais.md`: esquema completo de campos y trucos de acceso por país (PBAC vía indicadores.ar, Postor para ComprasMX, todolicitaciones.cl, Boletín Oficial, etc.).
Leelos con `grep -n` / `sed -n 'A,Bp'` buscando el país o el tema; nunca con Read del archivo entero.

## Lo que ya hace solo la captura automática (no lo busques a mano)
GitHub Actions corre `captura/run.mjs` y `captura/publicar.mjs` todos los días a las 4:40 (Argentina):
- TED (Italia y España) y PNCP (Brasil): licitaciones cardiovasculares, de diabetes, cirugía general e imágenes con renglones separados, etapas, anexos, adjudicaciones de PNCP con precio por ítem.
- España: Plataforma de Contratación (organismos del Estado) y autonomías con portal propio (Madrid, Cataluña, Andalucía, País Vasco); solo abiertas.
- Argentina: COMPR.AR (sin renglones) y PAMI (nivel central, UGL y hospitales propios, agrupadas por delegación y rubro).
- México: compras federales (ComprasMX, partida por partida) y portales estatales, vía Postor Abierto.
No busques a mano en COMPR.AR, PAMI, ComprasMX ni la plataforma española; sí en PBAC, BAC, provincias, hospitales, Chile, COFEPRIS y DOF. Si `errores` de estado.json nombra una fuente, esa sí revisala a mano hoy.
Las publica en noticias.json (AR), noticias-br/it/es/mx.json y adjudicaciones-br.json con `"automatica": true`.
La web pública radarsalud.app (páginas por país/especialidad/noticia) se regenera y publica sola con `.github/workflows/web.yml` cada vez que cambian los noticias*.json: no la armes a mano.
Vos solo mirás `captura/datos/estado.json` (última corrida y errores) y la contás en el mensaje final. No edites noticias con `"automatica": true` (se regeneran). Las "Próximas compras" (predicciones-*.json) las arma `captura/predicciones.mjs` con las adjudicaciones: cargá bien `vence` en cada adjudicación y no edites esos archivos a mano. No busques en TED ni en PNCP.

## Países y rubros
- Activos: Argentina (noticias.json), Brasil (-br), Chile (-cl), España (-es), Italia (-it), México (-mx).
- Perú y Colombia: congelados, no los toques. Oncología: no cargar nada nuevo.
- Diabetes (desde 21/12/2026): rubro "diabetes" en los 6 países; reglas en docs/fuentes-y-reglas.md, sección "Diabetes". Fertilidad / FIV se eliminó: no cargar nada.
- Desde 22/12/2026: diabetes, cirugía general ("cirugia") e imágenes ("imagenes") se buscan TODOS los días en los 6 países. La captura automática ya los incluye para ES, IT y BR (captura/lib/rubros.mjs).
- Idioma: texto principal en español y `trad.en` (también en México y Brasil desde el 16/12). El app usa `trad[idioma]` si existe y si no el texto principal.

## Formato mínimo (detalle en docs/fuentes-por-pais.md, primeras líneas)
- Noticia: id, nivel (rojo|amarillo|verde), tipo (licitacion|prohibicion|otro), rubro (cardiovascular|diabetes|imagenes|cirugia|dispositivos|traumatologia|medicamentos|otros), fecha, ambito, organismo, titulo, resumen, accion, fuente{nombre,url}, trad.en{titulo,resumen,accion}. Licitaciones: lista `licitaciones` [{numero, objeto, apertura?, hora?, monto?, lugar?, rubro, trad.en.objeto}], `etapa`, `claves`, `renglones_total`.
- Adjudicación: id, fecha, ambito, organismo, procedimiento, objeto, rubro, proveedor, monto (número), moneda, detalle, vence, precios?, fuente, trad.en{objeto,detalle}.
- Editá siempre con Python (json.load / json.dump ensure_ascii=False indent=1 + "\n"); nunca reescribas un archivo a mano.
- Antes de agregar, buscá duplicados con grep del número de proceso/expediente/TED/PNCP en el archivo del país.
- Cero invención: cada dato verificado en la fuente.
