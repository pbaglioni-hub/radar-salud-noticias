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

## Lectura de anexos técnicos en licitaciones cardiovasculares (agregado 16/12/2026 a pedido de Pablo)

En licitaciones cardiovasculares el título suele ser genérico ("Adquisición de insumos médicos", "Material de curación", "Suministro de dispositivos médicos"). Las medidas recién aparecen en el Anexo Técnico, Pliego de Especificaciones Técnicas, Ficha Técnica o Capitolato Tecnico, que viene en PDF o Excel. En CADA corrida, antes de publicar una licitación cardiovascular (o una de título genérico que pueda serlo):

1. Abrí los documentos adjuntos del aviso (anexo técnico, pliego, ficha técnica, capitolato tecnico, lista de lotes o renglones). Usá WebFetch para PDF y páginas. Si el archivo es Excel o ZIP y se puede bajar desde Bash, bajalo a una carpeta propia y leelo con Python (openpyxl o pandas). Si el portal pide login o bloquea la descarga, seguí sin el anexo y aclará en el "resumen" que no se pudo leer.
2. Si el título es genérico, usá el anexo para decidir si la licitación es cardiovascular y con qué rubro va. Si el anexo muestra que no es cardiovascular, no la cargues como cardiovascular.
3. Sacá del anexo las especificaciones que le sirven a un proveedor para saber si su producto entra:
   - Stents coronarios y periféricos: diámetros y longitudes, plataforma (cromo-cobalto, platino-cromo, nitinol), droga y polímero (biodegradable, durable o sin polímero), perfil de cruce.
   - Balones: tipo (semicompliante, no compliante, liberador de droga, de corte o scoring), diámetros y longitudes, presión nominal y de ruptura.
   - Introductores, catéteres guía y diagnósticos: French, longitud, curvas.
   - Guías: diámetro (0,014", 0,035"), longitud, punta.
   - Válvulas (TAVI, mitral, tricúspide): tamaños, autoexpandible o balón-expandible, vía de acceso, perfil del sistema de liberación.
   - Marcapasos, cardiodesfibriladores y resincronizadores: cámaras, compatibilidad con resonancia magnética, telemonitoreo, longevidad.
   - Endoprótesis y oclusores: diámetros, longitudes, configuración, compatibilidad con introductor.
   - Cualquier otro requisito excluyente: compatibilidad con resonancia, certificación, comodato de equipos, consignación, plazo de entrega.
4. Volcá eso en la noticia:
   - En el "objeto" de cada renglón de "licitaciones", agregá las medidas clave en forma compacta (por ejemplo "Stent coronario liberador de everolimus, polímero biodegradable, Ø 2,25–4,0 mm x 8–38 mm, perfil ≤ 1,0 mm"), con su trad.en.objeto.
   - En el "resumen", 1 o 2 frases con los requisitos excluyentes más importantes y el nombre del documento de donde salen (por ejemplo "según el Anexo Técnico N° 1").
   - No inventes medidas: si el anexo no las trae, no las pongas.

## Países y rubros que salieron de la app (16/12/2026, a pedido de Pablo)

- Perú y Colombia ya no están en la app (versión 2.5.2). Desde ahora NO actualices noticias-pe.json, noticias-co.json, adjudicaciones-pe/co ni predicciones-pe/co. No los borres: quedan como están por si vuelven.
- Oncología (medicamentos oncológicos, radioterapia, aceleradores lineales, quimioterapia) se ocultó en la app hasta que haya clientes interesados. NO cargues noticias, licitaciones ni adjudicaciones nuevas de oncología en ningún país. Lo ya cargado no se borra.
- Si una licitación mezcla renglones de oncología con otros rubros, cargá solo los renglones que no son de oncología.
