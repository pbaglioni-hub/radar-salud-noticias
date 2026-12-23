# Captura automática de licitaciones cardiovasculares

Programa que corre solo todos los días (GitHub Actions, `.github/workflows/captura.yml`, 4:40 de Argentina) y deja los resultados en `captura/datos/`. La tarea diaria de Claude (6:20) los usa para escribir las noticias.

## Fuentes (fase 1)

| Fuente | País | Cómo |
|---|---|---|
| TED | Italia, España | API v3 pública: CPV cardiovasculares + búsqueda por términos |
| PNCP | Brasil | API pública de consulta: compras publicadas, ítems, resultados, atas y archivos |

Próximas: Datos Abiertos ChileCompra (Chile), ANAC/BDNCP (Italia), PLACSP (España), Compras MX (México), COMPR.AR y portales provinciales (Argentina).

## Los cuatro procesos

1. **Captura**: revisa lo publicado en los últimos días. En PNCP solo abre los procesos de salud (comprador u objeto de salud) para no bajar miles de ítems.
2. **Anexos**: guarda los enlaces a edital, termo de referência, pliegos y el PDF del aviso TED (no los archivos).
3. **Seguimiento**: vuelve a mirar cada día los procesos abiertos (hasta 180 días): resultados por ítem (ganador y precio), atas de registro de precios, correcciones y adjudicaciones de TED.
4. **Duplicados**: cada proceso guarda todas sus claves (número de control PNCP, número TED, identificador de procedimiento TED, expediente). `datos/claves.json` es el índice global: si llega el mismo proceso por otro portal, se actualiza el existente.

## Renglones

Cada ítem o lote se clasifica por separado con `lib/cardio.mjs` (ES/PT/IT/EN, marcas, exclusiones de urología, endoscopia, neuro, etc.). Un proceso se guarda solo si tiene al menos un renglón cardiovascular, y se guardan solo esos renglones, con `renglonesTotal` = total del proceso.

## Etapas

`plan`, `nueva`, `modificacion`, `adjudicacion`, `orden_compra`, `prorroga`. Cada cambio queda en `historial`.

## Archivos

- `datos/procesos-XX.json`: procesos por país (br, it, es…).
- `datos/novedades.json`: qué cambió en cada corrida (últimas 14).
- `datos/claves.json`: índice de claves para duplicados.
- `datos/estado.json`: última corrida, duración y errores.

## Correr a mano

```
node captura/run.mjs --dias 2            # todo
node captura/run.mjs --solo ted --dias 15
node captura/run.mjs --solo pncp --dias 1 --sin-seguimiento
```

## Fuentes agregadas el 22 y 23/12/2026

- `fuentes/placsp.mjs`: España, dos feeds de datos abiertos (organismos del Estado y autonomías). Descarga en paralelo; si algo falla, la próxima corrida vuelve a leer desde el mismo punto (`estado.placsp`, `estado.placspAutonomias`).
- `fuentes/comprar.mjs`: Argentina, lista "apertura próxima" de COMPR.AR, con reintentos.
- `fuentes/pami.mjs`: Argentina, buscador de compras en curso de PAMI.
- `fuentes/postor.mjs`: México, API pública de Postor Abierto (CC BY 4.0).
