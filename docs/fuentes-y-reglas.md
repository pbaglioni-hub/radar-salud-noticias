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

## Fuentes de licitaciones de Argentina (agregado 16/12/2026 a pedido de Pablo)

Agregado 21/12/2026 a pedido de Pablo (hospitales que publican fuera de COMPR.AR y agregadores):
- Hospital Dr. René Favaloro SAMIC (La Matanza): https://hospitalfavaloro.org/licitaciones/ — lista de PDF (PBCP + pedido de cotización); la fecha y hora de apertura están en el punto 7 del PBCP. Compra cada año laboratorio, descartables, medicamentos, parenterales y mantenimiento biomédico.
- Hospital Garrahan: https://compras.garrahan.gov.ar/Licitaciones/Llamado — tabla de llamados vigentes con apertura y pliego (el 21/12 estaba vacía).
- Plataforma PyME (APyME): https://plataformapyme.org/licitaciones — agregador gratuito de COMPR.AR, PBAC, Entre Ríos y Rosario; útil para descubrir compras de hospitales bonaerenses y de Entre Ríos. No es fuente oficial: verificá cada dato en el portal oficial antes de cargar y poné ese portal como fuente.
- prove.ar: agregador pago, sin datos visibles sin suscripción. No usar como fuente.

En CADA corrida, para Argentina (noticias.json), revisá además estas fuentes buscando licitaciones y compras de salud (hospitales, ministerios de salud, obras sociales provinciales), con prioridad cardiovascular. Usá WebFetch; si un portal no carga, pide login o no tiene buscador público, buscá con WebSearch "licitación <provincia> hospital <rubro>" limitado a su dominio y seguí con la siguiente fuente. No repitas avisos ya cargados (buscá el número de expediente o proceso en noticias.json).

| Fuente | Cobertura | URL |
|---|---|---|
| COMPR.AR | Nación (y provincias adheridas: Mendoza, Río Negro, Catamarca) | https://comprar.gob.ar/ |
| Boletín Oficial nacional, 3.ª sección | Nación | https://www.boletinoficial.gob.ar/seccion/tercera |
| PBAC | Provincia de Buenos Aires | https://pbac.cgp.gba.gov.ar/ |
| BAC | CABA | https://www.buenosairescompras.gob.ar/ |
| Santa Fe Compras | Santa Fe | https://www.santafe.gov.ar/gestionesdecompras/ |
| Boletín Oficial Santa Fe | Santa Fe | https://www.santafe.gov.ar/boletinoficial/ |
| Córdoba Compras | Córdoba | https://webecommerce.cba.gov.ar/ |
| Mendoza Compras | Mendoza | https://www.mendoza.gov.ar/ (sección compras) |
| San Luis Compras | San Luis | https://compras.sanluis.gov.ar/ |
| Salta Compra | Salta | https://compras.salta.gov.ar/ |
| CO.DI.NEU | Neuquén | https://www.neuquen.gov.ar/ (sección compras / contrataciones) |
| Tucumán Compras | Tucumán | https://compras.tucuman.gov.ar/ |
| Entre Ríos Compras | Entre Ríos | https://www.entrerios.gov.ar/ (sección compras) |
| Compras Públicas San Juan | San Juan | https://www.sanjuan.gob.ar/ (sección compras) |
| Compras Gobierno Chaco | Chaco | https://chaco.gov.ar/ (sección compras) |
| Corrientes | Corrientes | https://www.corrientes.gob.ar/ (sección compras / licitaciones) |
| Licitaciones Chubut | Chubut | https://www.chubut.gov.ar/ (sección licitaciones) |
| Compras Tierra del Fuego | Tierra del Fuego | https://www.tierradelfuego.gob.ar/ (sección compras) |
| Contrataciones Santa Cruz | Santa Cruz | https://www.santacruz.gob.ar/ (sección contrataciones) |

- Varias URLs son la página general del gobierno: la primera vez que entres, buscá dentro del sitio la sección de compras o licitaciones y anotá la dirección exacta en este archivo (reemplazá la de la tabla) para las próximas corridas.
- Si una dirección no existe o no corresponde a compras del gobierno, anotalo en este archivo con la fecha y dejá de consultarla, así Pablo puede corregirla.
- En "fuente" de cada noticia poné el nombre del portal de esta tabla y la URL del aviso concreto (no la portada).
- Aplicá la lectura de anexos técnicos de arriba también a estas licitaciones.

## Fuentes de Brasil — prioridad máxima (agregado 16/12/2026 a pedido de Pablo)

En CADA corrida, para Brasil (noticias-br.json y adjudicaciones-br.json), revisá estas fuentes antes que las demás, con prioridad cardiovascular (stent, cateter, marca-passo, cardiodesfibrilador, válvula cardíaca/TAVI, endoprótese, hemodinâmica, OPME cardiovascular):

| Fuente | Para qué | URL |
|---|---|---|
| PNCP – Portal Nacional de Contratações Públicas | Licitaciones federales, estaduales y municipales | https://pncp.gov.br/ |
| Compras.gov.br | Contrataciones federales | https://www.gov.br/compras/pt-br |
| EBSERH | Hospitales universitarios federales | https://www.gov.br/ebserh/pt-br |
| Ministério da Saúde | Compras y programas nacionales | https://www.gov.br/saude/pt-br |
| BPS – Banco de Preços em Saúde | Precios pagados y compras de dispositivos médicos | https://dadosabertos.saude.gov.br/dataset/bps |
| Dados Abertos SUS | Datos sanitarios de apoyo | https://dadosabertos.saude.gov.br/ |

- PNCP tiene API pública de consulta (sin login): https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao?dataInicial=AAAAMMDD&dataFinal=AAAAMMDD&codigoModalidadeContratacao=6&pagina=1 (6 = pregão eletrônico; probá también 8 = dispensa y 4 = concorrência eletrônica). Filtrá por "objetoCompra" con las palabras cardiovasculares de arriba. Si la API no responde desde Bash, usá WebFetch o WebSearch con site:pncp.gov.br.
- EBSERH y Ministério da Saúde: buscá pregões y atas de registro de preços de insumos cardiovasculares; los avisos suelen terminar publicados en PNCP, así que no dupliques (compará el número de controle PNCP).
- BPS: usalo para adjudicaciones y precios (adjudicaciones-br.json): precio unitario pagado, comprador y proveedor ganador de dispositivos cardiovasculares. No es fuente de licitaciones abiertas.
- Dados Abertos SUS: solo de apoyo (contexto, volúmenes); no generes noticias a partir de ahí salvo que haya una novedad concreta.
- Aplicá la lectura de anexos técnicos (Termo de Referência / Edital, anexo de especificações) a estas licitaciones.
- En "fuente" de cada noticia poné el nombre del portal y la URL del aviso concreto.

## Fuentes de Chile — prioridad alta (agregado 16/12/2026 a pedido de Pablo)

En CADA corrida, para Chile (noticias-cl.json y adjudicaciones-cl.json), revisá estas fuentes con prioridad cardiovascular (stent, catéter, marcapaso, desfibrilador, válvula cardíaca/TAVI, endoprótesis, hemodinamia, insumos de pabellón cardiovascular):

| Fuente | Para qué | URL |
|---|---|---|
| Mercado Público | Licitaciones | https://www.mercadopublico.cl/ |
| API Mercado Público | Consulta automatizada de licitaciones y órdenes de compra | https://api.mercadopublico.cl/ |
| Datos Abiertos ChileCompra | Historial, adjudicaciones y órdenes de compra | https://datos-abiertos.chilecompra.cl/ |
| ChileCompra | Convenios marco y compras públicas | https://www.chilecompra.cl/ |
| CENABAST | Abastecimiento sanitario (compras centralizadas para hospitales) | https://www.cenabast.cl/ |
| Ministerio de Salud | Compras y programas de salud | https://www.minsal.cl/ |

- La API de Mercado Público pide un "ticket" (clave gratuita que se saca con ClaveÚnica a nombre de una persona). No hay ticket configurado todavía: no lo inventes ni intentes registrarte. Mientras tanto, usá WebFetch/WebSearch sobre mercadopublico.cl (fichas de licitación con su código, por ejemplo 1234-56-LE26) y avisá en el resumen de la corrida que con un ticket se podría automatizar. Si en el futuro Pablo agrega la variable MERCADOPUBLICO_TICKET al entorno, usala: https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?fecha=DDMMAAAA&ticket=...
- Datos Abiertos ChileCompra: usalo para adjudicaciones-cl.json (quién ganó, a qué precio, qué hospital compró). No es fuente de licitaciones abiertas.
- CENABAST: buscá licitaciones e intermediaciones de dispositivos médicos e insumos cardiovasculares; suelen estar también en Mercado Público, así que compará el código antes de agregar.
- ChileCompra (convenios marco) y Minsal: solo cuando haya una novedad concreta (convenio nuevo, cambio de reglas, programa con compras asociadas).
- Aplicá la lectura de anexos técnicos (bases técnicas, especificaciones técnicas) a estas licitaciones.
- En "fuente" de cada noticia poné el nombre del portal y la URL de la ficha concreta.

## Fuentes de México — prioridad máxima (agregado 16/12/2026 a pedido de Pablo)

En CADA corrida, para México (noticias-mx.json y adjudicaciones-mx.json), revisá estas fuentes antes que las demás, con prioridad cardiovascular (stent, catéter, marcapasos, desfibrilador, válvula cardíaca/TAVI, endoprótesis, hemodinamia):

| Fuente | Para qué | URL |
|---|---|---|
| Compras MX | Contrataciones federales vigentes | https://comprasmx.buengobierno.gob.mx/ |
| CompraNet histórico | Historial de procedimientos y fallos | https://historico-compranet.buengobierno.gob.mx/ |
| IMSS | Compras hospitalarias (licitaciones, compras consolidadas, unidades médicas de alta especialidad) | https://www.imss.gob.mx/ |
| ISSSTE | Adquisiciones sanitarias | https://www.gob.mx/issste |
| INSABI (archivo) | Antecedentes de adquisiciones | https://www.gob.mx/insabi |
| Secretaría de Salud | Contrataciones sanitarias | https://www.gob.mx/salud |

- Compras MX es la fuente principal de licitaciones abiertas: cada noticia va con el número de procedimiento (por ejemplo LA-50-GYR-050GYR019-N-123-2026) y la URL del expediente.
- CompraNet histórico: usalo para adjudicaciones-mx.json (fallos, proveedor ganador, montos) y para encontrar compras que se repiten cada año; no es fuente de licitaciones abiertas.
- IMSS e ISSSTE: buscá convocatorias, compras consolidadas y fallos de insumos cardiovasculares. Suelen estar también en Compras MX: compará el número de procedimiento antes de agregar para no duplicar.
- INSABI ya no existe como comprador (se extinguió en 2023; sus funciones pasaron a IMSS-Bienestar). Usalo solo como antecedente histórico, nunca como licitación vigente.
- Secretaría de Salud: solo cuando haya una contratación o una regla nueva concreta.
- Aplicá la lectura de anexos técnicos (anexo técnico, cédula de especificaciones, propuesta técnica) a estas licitaciones.
- En "fuente" de cada noticia poné el nombre del portal y la URL del aviso concreto.

## Fuentes de España — prioridad alta (agregado 16/12/2026 a pedido de Pablo)

En CADA corrida, para España (noticias-es.json y adjudicaciones-es.json), además de la búsqueda en TED de arriba, revisá estas fuentes con prioridad cardiovascular (stent, marcapasos, desfibrilador, válvula cardíaca/TAVI, endoprótesis, hemodinámica, electrofisiología):

| Fuente | Para qué | URL |
|---|---|---|
| PLACSP – Plataforma de Contratación del Sector Público | Plataforma nacional (incluye la mayoría de hospitales y servicios de salud) | https://contrataciondelestado.es/ |
| TED | Licitaciones europeas (ya cubierto arriba) | https://ted.europa.eu/ |
| Plataforma de Contratación Pública de Cataluña | Contrataciones catalanas (ICS, CatSalut, consorcios) | https://contractaciopublica.cat/ |
| Contratación Euskadi | País Vasco (Osakidetza) | https://www.contratacion.euskadi.eus/ |
| Contratación Andalucía | Andalucía (SAS) | https://www.juntadeandalucia.es/contratacion/ |
| Ministerio de Hacienda | Datos abiertos nacionales de contratación | https://www.hacienda.gob.es/ |

- PLACSP publica datos abiertos (sindicación ATOM) que difunde Hacienda. Si podés bajarlos desde Bash, filtrá por CPV 33100000-33199999 y 33180000 y por palabras cardiovasculares; si no, usá WebFetch/WebSearch con site:contrataciondelestado.es.
- Cataluña, Euskadi y Andalucía tienen plataforma propia y muchas licitaciones de sus servicios de salud no están en PLACSP: revisalas aparte.
- Los contratos grandes también salen en TED: compará el número de expediente y el número TED antes de agregar, para no duplicar.
- Aplicá la lectura de anexos técnicos (Pliego de Prescripciones Técnicas, PPT) a estas licitaciones.
- En "fuente" de cada noticia poné el nombre del portal y la URL del anuncio concreto.

## Fuentes de Italia — prioridad máxima (agregado 16/12/2026 a pedido de Pablo)

En CADA corrida, para Italia (noticias-it.json y adjudicaciones-it.json), además de TED, revisá estas fuentes antes que las demás, con prioridad cardiovascular (stent, pacemaker, defibrillatori, valvole cardiache/TAVI, endoprotesi, emodinamica, elettrofisiologia, occlusori):

| Fuente | Alcance | Para qué | URL |
|---|---|---|---|
| ANAC – BDNCP | Nacional | Base de datos nacional de contratos públicos | https://pubblicitalegale.anticorruzione.it/bdncp |
| Consip – Acquistinretepa | Nacional | Acuerdos marco y convenciones | https://www.acquistinretepa.it/ |
| ARIA / SINTEL | Lombardía | Dispositivos cardiovasculares | https://www.ariaspa.it/ |
| Intercent-ER / SATER | Emilia-Romaña | Material de hemodinamia | https://intercenter.regione.emilia-romagna.it/ |
| START | Toscana | Contrataciones regionales (ESTAR) | https://start.toscana.it/ |
| So.Re.Sa. | Campania | Compras sanitarias | https://www.soresa.it/ |
| EmPULIA | Apulia | Compras regionales | https://www.empulia.it/ |
| SardegnaCAT | Cerdeña | Contrataciones electrónicas | https://www.sardegnacat.it/ |

- ANAC BDNCP (pubblicità legale): es la base nacional obligatoria desde 2024; usala para encontrar bandi nuevos y esiti/aggiudicazioni (adjudicaciones-it.json). Buscá por CIG para no duplicar.
- Las centrales regionales (ARIA, Intercent-ER, START/ESTAR, So.Re.Sa., EmPULIA, SardegnaCAT) hacen las grandes gare aggregate de hemodinamia y dispositivos: revisá sus "bandi e avvisi" y "esiti". Muchas también salen en TED: compará el número TED y el CIG antes de agregar.
- Consip: solo cuando haya una convenzione o accordo quadro nuevo de dispositivos cardiovasculares.
- Seguí el formato de las licitaciones grandes descrito arriba (una noticia por gara, lotes principales en "licitaciones").
- Aplicá la lectura de anexos técnicos (capitolato tecnico, allegato lotti) a estas licitaciones.
- En "fuente" de cada noticia poné el nombre del portal y la URL del bando concreto.

## Fuentes internacionales / multilaterales (agregado 16/12/2026 a pedido de Pablo)

Sirven para distribuidores que venden a proyectos de organismos multilaterales. Revisalas en CADA corrida, después de las fuentes de cada país:

| Fuente | Qué aporta | URL |
|---|---|---|
| UNGM | Compras de Naciones Unidas (OPS/PAHO, UNOPS, UNICEF, PNUD) | https://www.ungm.org/ |
| World Bank Procurement | Proyectos sanitarios financiados por el Banco Mundial | https://projects.worldbank.org/en/projects-operations/procurement |
| The Global Fund | Compras para programas de salud | https://www.theglobalfund.org/en/business-opportunities/ |
| BID – Project Procurement | Proyectos de salud en Latinoamérica financiados por el BID | https://www.iadb.org/en/project-procurement |
| TED | Contrataciones europeas (ya cubierto en España e Italia) | https://ted.europa.eu/ |

- Cargá solo avisos de salud (equipamiento hospitalario, dispositivos médicos, cardiovascular primero) cuyo país beneficiario o comprador sea uno de los 6 países de la app: Argentina, Brasil, Chile, España, Italia o México. Lo de otros países no se carga.
- Cada aviso va en el archivo del país beneficiario (por ejemplo un préstamo BID para hospitales de Argentina va en noticias.json), con "ambito": "Internacional", "organismo": el multilateral y la agencia ejecutora del país (por ejemplo "BID · Ministerio de Salud de la Nación"), y "rubro" según lo que se compra.
- Si un aviso es regional y cubre varios de los 6 países, cargalo una vez en cada país afectado, con el mismo id base más el código del país.
- UNGM y World Bank: priorizá "Invitation for Bids", "Request for Quotation" y "General Procurement Notice" de proyectos de salud; un General Procurement Notice va como nivel "amarillo" (anuncia compras futuras), una licitación abierta según la regla habitual.
- The Global Fund compra sobre todo medicamentos y pruebas para VIH, tuberculosis y malaria: cargalo solo si hay algo de dispositivos o equipamiento para uno de los 6 países (es raro).
- No repitas: compará el número de referencia del aviso (UNGM ref., WB project ID + número de paquete, BID número de operación) con lo ya cargado.
- En "fuente" poné el nombre del portal y la URL del aviso concreto.

## Filtros cardiovasculares: términos, marcas y códigos (agregado 16/12/2026 a pedido de Pablo)

Para no perder licitaciones, en CADA corrida y en TODOS los países buscá por estas especialidades usando sinónimos en español, portugués, italiano e inglés, marcas y códigos de clasificación. Un aviso con título genérico que contenga cualquiera de estos términos en sus lotes o anexos es cardiovascular (rubro "cardiovascular").

| Especialidad | Términos (ES / PT / IT / EN) | Marcas que delatan el producto |
|---|---|---|
| TAVI | TAVI, TAVR, válvula aórtica transcatéter / válvula aórtica transcateter / valvola aortica transcatetere / transcatheter aortic valve, implante valvular aórtico percutáneo | SAPIEN, Evolut, CoreValve, ACURATE, Navitor, Myval, Allegra, Portico |
| Intervencionismo mitral | TEER mitral, reparación borde a borde / reparo borda a borda / riparazione edge-to-edge, clip mitral | MitraClip, PASCAL, Tendyne, Intrepid |
| Intervencionismo tricuspídeo | reparación tricuspídea, TEER tricuspídeo, reemplazo tricuspídeo transcatéter | TriClip, PASCAL, EVOQUE, TricValve |
| Hemodinamia | stent coronario, DES / stent farmacológico / stent medicato, balón de angioplastia / cateter balão / palloncino, balón liberador de droga (DCB), catéter guía y diagnóstico, guía 0,014", introductor, litotricia intravascular, aterectomía, IVUS, OCT, FFR | Xience, Synergy, Onyx, Resolute, Orsiro, Ultimaster, Shockwave, Rotablator |
| Electrofisiología | catéter de ablación / cateter de ablação / catetere ablazione, crioablación, ablación por campo pulsado (PFA), mapeo electroanatómico, introductor transeptal | CARTO, EnSite, Rhythmia, Arctic Front, FARAPULSE, PulseSelect, Affera |
| Marcapasos | marcapasos unicameral / bicameral, marca-passo / pacemaker / stimolatore cardiaco mono/bicamerale, leadless, electrodos de estimulación | Micra, AVEIR, Azure, Assurity, Edora, Accolade |
| Desfibriladores | cardiodesfibrilador implantable, CDI, DAI, ICD, S-ICD, desfibrilador / cardioversor-desfibrilador / defibrillatore impiantabile | EMBLEM S-ICD, Cobalt, Gallant, Intica |
| Resincronización | CRT-P, CRT-D, resincronizador / ressincronizador / resincronizzazione | (mismas marcas que marcapasos y DAI) |
| Cirugía cardiovascular | prótesis valvular mecánica o biológica / prótese valvar / protesi valvolare, anillo de anuloplastia, injerto o prótesis vascular / enxerto vascular / protesi vascolare, oxigenador, circulación extracorpórea | Perceval, Inspiris, Magna, On-X, Hemashield, Gelweave |
| Soporte circulatorio | ECMO, Impella, balón de contrapulsación intraaórtico / balão intra-aórtico / contropulsatore, asistencia ventricular (LVAD) | Impella, Cardiosave, CardioHelp, Rotaflow, HeartMate |

Códigos de clasificación (buscá también por estos, además de las palabras):
- UE (TED, PLACSP, ANAC): CPV 33182000 (dispositivos de apoyo cardíaco) y sus subcódigos 33182100 (desfibrilador), 33182200 y 33182210 (marcapasos), 33182300 (cirugía cardíaca); 33141200 y 33141210 (catéteres y balones); 33184000 (prótesis); 33111720 (angiografía); 33190000 (material médico diverso, revisar lotes).
- Brasil (PNCP): buscá en "objetoCompra" y en los ítems las palabras en portugués de la tabla; OPME cardiovascular suele venir como "órteses, próteses e materiais especiais".
- México (Compras MX): las palabras en español de la tabla dentro de la descripción de partidas.
- Usá cada término por separado (una búsqueda por término), como en la búsqueda de TED.
- La app ya clasifica estos productos por sí sola (desde la versión siguiente a la 2.5.2 suma Electrofisiología, Soporte circulatorio y Cirugía cardiovascular): poné "rubro": "cardiovascular" y en el "objeto" de cada renglón el nombre del producto con sus términos, para que la app lo reconozca.

## Renglones, etapas y duplicados (agregado 16/12/2026 a pedido de Pablo)

**Renglones por separado.** Una licitación hospitalaria puede tener 200 renglones y solo 3 cardiovasculares. No te quedes con el título: abrí la lista de renglones/lotes/ítems (anexo, planilla de ítems, PNCP itens, allegato lotti) y cargá en "licitaciones" SOLO los renglones cardiovasculares, cada uno por separado ("numero" = "Renglón N" / "Lote N" / "Item N" + número del proceso). Agregá a la noticia el campo "renglones_total" (número total de renglones del proceso) y poné en el "resumen" algo como "3 de 200 renglones son cardiovasculares". Si el proceso tiene 0 renglones cardiovasculares, no lo cargues como cardiovascular.

**Etapa del proceso.** Toda noticia de tipo "licitacion" lleva el campo "etapa" con uno de estos valores:
- "nueva": licitación o convocatoria nueva.
- "modificacion": aclaración, circular, enmienda, prórroga de la fecha de apertura o cambio de pliego de un proceso ya publicado.
- "adjudicacion": adjudicación, fallo, preadjudicación, dictamen de evaluación.
- "orden_compra": orden de compra, contrato firmado, ata de registro de preços firmada.
- "prorroga": renovación o prórroga de un contrato vigente.
- "plan": plan anual de compras, programa de adquisiciones, aviso previo (PIN, General Procurement Notice).
Para "modificacion" y "adjudicacion" de un proceso que ya está cargado, actualizá la noticia existente (cambiá "etapa", sumá lo nuevo al "resumen" y actualizá "fecha") en vez de crear otra; si además tenés precio y ganador, cargalo también en adjudicaciones-XX.json. "plan" va en nivel "amarillo".

**Duplicados entre portales.** Agregá a cada noticia de licitación el campo "claves": lista de todos los identificadores del proceso que encuentres (número de expediente o proceso del portal nacional, número TED, CIG en Italia, número de controle PNCP en Brasil, código de Mercado Público, número de procedimiento de Compras MX, referencia UNGM/BM/BID). Antes de agregar una licitación, buscá cada una de sus claves en el archivo del país; si alguna coincide, es el mismo proceso: actualizá el existente y sumá las claves nuevas, no lo dupliques.

## Diabetes (agregado 21/12/2026 a pedido de Pablo; reemplaza el rubro Fertilidad / FIV, que se eliminó)

Rubro "diabetes" en los 6 países. Igual que en cardiovascular, cero invención: cada dato verificado en la fuente. No cargar nada de fertilidad / FIV.

Qué buscar:
- Licitaciones y compras públicas: monitoreo continuo de glucosa (sensores CGM), bombas de insulina y sus insumos, glucómetros, tiras reactivas y lancetas, insulinas y lapiceras/agujas, antidiabéticos (metformina, iSGLT2, iDPP4, GLP-1 como semaglutida/liraglutida/dulaglutida, tirzepatida), pie diabético y curaciones avanzadas.
- Novedades: alertas y retiros de reguladores sobre sensores, bombas, glucómetros, tiras o insulinas; aprobaciones y precios de GLP-1; cambios de cobertura pública (programas de diabetes, provisión de insulina e insumos, ley de diabetes); faltantes de insulina o GLP-1.

Términos por idioma:
- Español: "diabetes", "insulina", "tiras reactivas", "glucómetro", "monitoreo continuo de glucosa", "bomba de insulina", "microinfusora", "semaglutida".
- Portugués: "diabetes", "insulina", "fitas reagentes", "glicosímetro", "monitorização contínua de glicose", "bomba de insulina", "canetas".
- Italiano: "diabete", "insulina", "strisce reattive", "glucometri", "monitoraggio continuo del glucosio", "microinfusori".
- Inglés: "diabetes", "insulin", "CGM", "insulin pump".

Dónde buscar (además de los portales de compras de cada país):
- Argentina: COMPR.AR, compras provinciales y de hospitales; ANMAT (Boletín Oficial) para productos y alertas; Programa Nacional de Diabetes / ley 26.914.
- Brasil: PNCP y Compras.gov.br (Ministério da Saúde, secretarias); ANVISA (alertas, registros); Farmácia Popular.
- Chile: Mercado Público y CENABAST; Minsal/GES diabetes; ISP para alertas.
- España: PLACSP y plataformas autonómicas (acuerdos marco de tiras, sensores, bombas); AEMPS.
- Italia: TED, ANAC-BDNCP y centrales regionales (gare di microinfusori, sensori, strisce); AIFA (nota 100, GLP-1); Ministero della Salute.
- México: ComprasMX/DOF (IMSS, ISSSTE, compra consolidada de insulinas y tiras); COFEPRIS.

Nivel: rojo para alertas o retiros de productos de diabetes; amarillo para licitaciones abiertas, faltantes y cambios regulatorios en trámite; verde para programas, coberturas y adjudicaciones.

## Alertas rojas: búsquedas y fuentes que funcionan (agregado 01/01/2027 a pedido de Pablo)
Todos los días, los 6 países. Ventana: últimos 7 días (no 3: muchas se difunden con demora). Sumar siempre mes y año a la búsqueda.
- Nivel rojo: retiro, prohibición, falsificación, robo, incautación o aviso de seguridad de un dispositivo o medicamento. Normas, fallos y cambios de cobertura van en amarillo.
- Prioridad: dispositivos cardiovasculares, otros dispositivos, medicamentos hospitalarios, resto. No cargar alimentos ni cosméticos sueltos.
- Cada alerta lleva producto, lote, empresa, motivo y número de norma. Lo que la fuente no diga se omite o se aclara. Preferir el documento oficial; si solo hay prensa, poner la nota como fuente.
- Duplicados: grep por número de norma, lote y marca en TODOS los niveles (una alerta puede estar cargada en amarillo).

Búsquedas por país:
- Italia (2): "AIFA ritiro lotti farmaco <mes año>" y "Ministero della Salute avviso sicurezza dispositivo Data di ricezione <mes año>". El sitio salute.gov.it bloquea la lectura directa: usar lo que muestre el buscador. Directo: https://www.gov.sm/pub1/GovSM/Authority-Sanitaria/Avvisi-di-Sicurezza.html (San Marino reenvía avisos de las filiales italianas; cargar solo si la carta dice que aplica a Italia), https://www.ilfarmacistaonline.it/lavoro-e-professioni/ y https://www.omceoge.it/home9/item/category/notizie-dall-aifa/ (retiros AIFA). Regione Lazio publica los PDF de AIFA. Además, NAS: "NAS sequestro dispositivi medici farmaci <mes año>" (rotar con las otras dos).
- Argentina (1): "ANMAT prohíbe disposición Boletín Oficial <día mes año>".
- Brasil (1): "Anvisa proíbe recolhimento suspende lote <mes año>". La norma está en in.gov.br (Resolução-RE).
- Chile (1): "ISP alerta retiro del mercado <mes año>". Alertas en ispch.cl/alerta.
- España (1): "AEMPS retirada alerta productos sanitarios medicamentos <mes año>". Directo: https://www.aemps.gob.es/
- México (1): "COFEPRIS alerta sanitaria <mes año>".
