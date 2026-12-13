# Instrucciones para la tarea diaria de Radar Salud

Este archivo complementa las instrucciones de la tarea programada "Actualizar noticias Radar Salud (nube)". Si algo de acá choca con esas instrucciones, valen las de la tarea, salvo lo que sigue, que es un agregado del 13/12/2026 a pedido de Pablo.

## Búsqueda por palabras en TED (Italia y España)

Entre el 13/11 y el 13/12/2026 no entró ninguna licitación cardiovascular de Italia: la mayoría de los avisos de hemodinamia, marcapasos, TAVI y endovascular vienen en TED con CPV genéricos, y la consulta por CPV no los encuentra. Con la búsqueda por texto aparecieron 8 (entre ellas AreaCom Abruzos, 428 M€ y 257 M€).

En CADA corrida, además de la consulta por CPV, repetí la consulta a la API de TED reemplazando la condición de CPV por búsqueda de texto, un término por consulta. Se hace con curl desde Bash (no pide aprobación):

```
curl -sS https://api.ted.europa.eu/v3/notices/search -H 'Content-Type: application/json' -d '{"query":"buyer-country=ITA AND notice-type IN (cn-standard pin-cfc-standard) AND publication-date>=AAAAMMDD AND FT~\"emodinamica\"","fields":["publication-number","publication-date","buyer-name","buyer-city","BT-21-Procedure","BT-24-Procedure","BT-21-Lot","BT-27-Lot","BT-27-Procedure","BT-131(d)-Lot","BT-131(t)-Lot"],"limit":100}'
```

- Italia (buyer-country=ITA): stent, pacemaker, defibrillatori, "valvole cardiache", TAVI, emodinamica, elettrofisiologia, ablazione, endoprotesi, cardiochirurgia, occlusore, angiografo.
- España (buyer-country=ESP): stent, marcapasos, desfibrilador, "válvula cardíaca", TAVI, hemodinámica, electrofisiología, endoprótesis.
- Usá como fecha mínima la de la licitación cardiovascular más reciente ya cargada en el archivo del país, menos 7 días.
- BT-21-Procedure y BT-24-Procedure vienen como texto, no como lista.
- Descartá los avisos que no son cardiovasculares (urología, endoscopia, oftalmología, neurocirugía, anestesia) leyendo el título y los nombres de lote, y no repitas avisos ya cargados: buscá el número de aviso en noticias-it.json / noticias-es.json antes de agregar.
- Las licitaciones grandes (hemodinamia regional de 60 a 120 lotes) van en UNA sola noticia, con los lotes principales en "licitaciones" (TAVI, mitral, tricúspide, marcapasos/DAI, stents, balones, litotricia, asistencia ventricular, oclusores, endoprótesis; "numero" = "Lotto N (TED NUMERO)", "lugar" = "TED · cierre de ofertas") y el resto resumido en el "resumen". Ejemplo de formato: las noticias it-areacom-abruzzo-emodinamica-2026 y it-basilicata-sua-emodinamica-potenza-matera-2026.
