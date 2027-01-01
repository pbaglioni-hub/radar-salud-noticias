#!/usr/bin/env python3
"""Genera las páginas públicas de radarsalud.app (por país, por especialidad y una por noticia)
a partir de los noticias*.json del repo. Uso: python3 web/generar_paginas.py <carpeta_salida> [AAAA-MM-DD]
Escribe <salida>/licitaciones/... y <salida>/sitemap.xml. No toca index.html."""
import json, sys, os, html, datetime, pathlib

REPO = pathlib.Path(__file__).resolve().parent.parent
SALIDA = pathlib.Path(sys.argv[1])
HOY = sys.argv[2] if len(sys.argv) > 2 else datetime.date.today().isoformat()
BASE = 'https://radarsalud.app'
APP = 'https://apps.apple.com/app/id6826929090'

PAISES = [
    # slug, sufijo, nombre, frase SEO (en el idioma local), portales
    ('argentina', '', 'Argentina', 'Licitaciones de salud en Argentina',
     'COMPR.AR, PAMI, Boletín Oficial, Buenos Aires Compras, PBAC y portales provinciales'),
    ('brasil', '-br', 'Brasil', 'Licitações de saúde no Brasil',
     'PNCP, Compras.gov.br, EBSERH e secretarias estaduais de saúde'),
    ('chile', '-cl', 'Chile', 'Licitaciones de salud en Chile',
     'Mercado Público (ChileCompra), CENABAST y hospitales públicos'),
    ('espana', '-es', 'España', 'Licitaciones sanitarias en España',
     'Plataforma de Contratación del Sector Público, plataformas autonómicas y TED'),
    ('italia', '-it', 'Italia', 'Gare d\u2019appalto sanitarie in Italia',
     'TED, ANAC-BDNCP, Consip, ARIA, Intercent-ER, So.Re.Sa. y centrales regionales'),
    ('mexico', '-mx', 'México', 'Licitaciones de salud en México',
     'ComprasMX, DOF, IMSS, ISSSTE, IMSS-Bienestar e institutos nacionales'),
]
RUBROS = {
    'cardiovascular': 'cardiovasculares', 'diabetes': 'de diabetes', 'imagenes': 'de diagnóstico por imágenes',
    'cirugia': 'de cirugía', 'traumatologia': 'de traumatología', 'dispositivos': 'de dispositivos médicos',
    'medicamentos': 'de medicamentos',
}
NIVEL = {'rojo': ('ROJO', '#D7263D'), 'amarillo': ('AMARILLO', '#E8A800'), 'verde': ('VERDE', '#2E9E4F')}
e = lambda s: html.escape(str(s or ''), quote=True)

CSS = """*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1B2436;line-height:1.55;font-size:17px;background:#fff}
a{color:#1E63FF}.ancho{max-width:960px;margin:0 auto;padding:0 20px}
header{background:linear-gradient(135deg,#0A2FD9 0%,#1E63FF 55%,#1FA2FF 100%);color:#fff;padding:0 0 36px}
nav{display:flex;justify-content:space-between;align-items:center;padding:16px 0 28px}nav a{color:#fff;text-decoration:none;font-weight:700}
nav .enl a{font-weight:400;margin-left:16px;font-size:15px;color:#E3E9FF}
h1{font-size:34px;line-height:1.15;margin:0 0 10px}header p{color:#DCE5FF;margin:0;max-width:760px}
.migas{font-size:14px;color:#DCE5FF;margin-bottom:10px}.migas a{color:#fff}
main{padding:28px 0 40px}h2{font-size:24px;margin:34px 0 12px}
.item{border:1px solid #DCE0E8;border-left:6px solid #1E63FF;border-radius:12px;padding:14px 16px;margin:0 0 12px}
.item h3{font-size:17px;margin:4px 0 6px}.item h3 a{color:#1B2436;text-decoration:none}.item h3 a:hover{text-decoration:underline}
.meta{font-size:13px;color:#586178}.chip{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.05em;color:#fff;border-radius:6px;padding:2px 7px;margin-right:6px}
.cta{background:#F2F5FF;border:1px solid #C9D6FF;border-radius:14px;padding:18px 20px;margin:30px 0}
.boton{display:inline-block;background:#0A2FD9;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:10px;margin-top:8px}
.rubros a{display:inline-block;border:1px solid #C9D6FF;border-radius:20px;padding:5px 12px;margin:0 6px 8px 0;text-decoration:none;font-size:14px}
table{border-collapse:collapse;width:100%;font-size:15px}td,th{border-bottom:1px solid #E4E7EE;padding:8px 6px;text-align:left;vertical-align:top}
footer{background:#0A2FD9;color:#DCE5FF;padding:26px 0;font-size:14px}footer a{color:#fff}"""


def pagina(ruta, titulo, descripcion, h1, intro, cuerpo, migas, jsonld=None):
    url = BASE + ruta
    ld = f'<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>' if jsonld else ''
    m = ' › '.join(f'<a href="{e(u)}">{e(t)}</a>' if u else e(t) for t, u in migas)
    doc = f"""<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(titulo)}</title><meta name="description" content="{e(descripcion)}"><link rel="canonical" href="{e(url)}">
<meta property="og:type" content="website"><meta property="og:url" content="{e(url)}"><meta property="og:title" content="{e(titulo)}">
<meta property="og:description" content="{e(descripcion)}"><meta property="og:image" content="{BASE}/icono.png"><link rel="icon" type="image/png" href="/favicon.png">
<style>{CSS}</style>{ld}</head><body><!--email_off-->
<header><div class="ancho"><nav><a href="/">Radar Salud</a><span class="enl"><a href="/licitaciones/">Licitaciones por país</a><a href="/#planes">Planes</a></span></nav>
<div class="migas">{m}</div><h1>{e(h1)}</h1><p>{intro}</p></div></header>
<main><div class="ancho">{cuerpo}
<div class="cta"><b>Recibí estas licitaciones y alertas filtradas por lo que vende tu empresa.</b><br>Radar Salud revisa cada día hábil los portales de compras y los reguladores de 6 países y te avisa antes de cada apertura. Plan Empresa para equipos de ventas de distribuidores de productos médicos.<br>
<a class="boton" href="{APP}">Descargar Radar Salud</a> &nbsp; <a href="/#planes">Ver planes</a></div>
</div></main><footer><div class="ancho">Radar Regulatorio de Salud · <a href="/">radarsalud.app</a> · <a href="mailto:soporte@radarsalud.app">soporte@radarsalud.app</a> · <a href="/privacidad/">Privacidad</a><br>
Información y análisis a partir de fuentes oficiales; no constituye asesoramiento legal. Verificá siempre el aviso oficial antes de ofertar.</div></footer><!--/email_off--></body></html>
"""
    destino = SALIDA / ruta.strip('/') / 'index.html'
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(doc, encoding='utf-8')
    return url


def aperturas(n):
    return sorted(str(l.get('apertura')) for l in n.get('licitaciones') or [] if l.get('apertura'))


def es_licitacion(n):
    return n.get('tipo') == 'licitacion' or bool(n.get('licitaciones'))


def tarjeta(n, pais_slug):
    col = NIVEL.get(n.get('nivel'), ('', '#1E63FF'))
    ab = [a for a in aperturas(n) if a >= HOY]
    extra = f' · Apertura {e(ab[0])}' if ab else ''
    return (f'<div class="item" style="border-left-color:{col[1]}"><div class="meta">'
            f'<span class="chip" style="background:{col[1]}">{col[0]}</span>{e(n.get("fecha"))} · {e(n.get("organismo"))}{extra}</div>'
            f'<h3><a href="/licitaciones/{pais_slug}/{e(n["id"])}/">{e(n.get("titulo"))}</a></h3>'
            f'<div>{e((n.get("resumen") or "")[:260])}{"…" if len(n.get("resumen") or "") > 260 else ""}</div></div>')


urls = []
indice = []
for slug, suf, nombre, frase, portales in PAISES:
    datos = json.load(open(REPO / f'noticias{suf}.json', encoding='utf-8'))['noticias']
    datos = [n for n in datos if n.get('rubro') != 'oncologia']
    datos.sort(key=lambda n: n.get('fecha') or '', reverse=True)
    lic = [n for n in datos if es_licitacion(n)]
    abiertas = sorted([n for n in lic if any(a >= HOY for a in aperturas(n))], key=lambda n: [a for a in aperturas(n) if a >= HOY][0])
    alertas = [n for n in datos if not es_licitacion(n)][:25]

    # una página por noticia
    for n in datos:
        filas = ''.join(
            f'<tr><td>{e(l.get("numero"))}</td><td>{e(l.get("objeto"))}</td><td>{e(l.get("apertura"))} {e(l.get("hora"))}</td><td>{e(l.get("monto"))}</td></tr>'
            for l in (n.get('licitaciones') or []))
        tabla = f'<h2>Procedimientos</h2><table><tr><th>Número</th><th>Objeto</th><th>Apertura</th><th>Monto</th></tr>{filas}</table>' if filas else ''
        fu = n.get('fuente') or {}
        fuente = f'<p><b>Fuente oficial:</b> <a href="{e(fu.get("url"))}" rel="nofollow noopener">{e(fu.get("nombre") or fu.get("url"))}</a></p>' if fu.get('url') else ''
        etapa = f'<p><b>Etapa:</b> {e(n.get("etapa"))}</p>' if n.get('etapa') else ''
        cuerpo = (f'<p class="meta">{e(n.get("fecha"))} · {e(n.get("organismo"))} · {e(n.get("ambito"))} · {e(nombre)}</p>'
                  f'<p>{e(n.get("resumen"))}</p>{etapa}'
                  + (f'<h2>Qué hacer</h2><p>{e(n.get("accion"))}</p>' if n.get('accion') else '') + tabla + fuente
                  + f'<p><a href="/licitaciones/{slug}/">← Más licitaciones y alertas de salud en {e(nombre)}</a></p>')
        tipo = 'Licitación' if es_licitacion(n) else 'Alerta sanitaria'
        urls.append(pagina(f'/licitaciones/{slug}/{n["id"]}/', f'{n.get("titulo")} | {tipo} en {nombre} · Radar Salud'[:150],
                           (n.get('resumen') or '')[:155], n.get('titulo'),
                           f'{tipo} · {e(n.get("organismo"))} · {e(nombre)}', cuerpo,
                           [('Radar Salud', '/'), ('Licitaciones', '/licitaciones/'), (nombre, f'/licitaciones/{slug}/'), (tipo, None)]))

    # páginas por especialidad
    chips = []
    for rub, txt in RUBROS.items():
        sel = [n for n in datos if n.get('rubro') == rub]
        if len(sel) < 2:
            continue
        chips.append(f'<a href="/licitaciones/{slug}/{rub}/">{e(rub.capitalize() if rub != "imagenes" else "Imágenes")} ({len(sel)})</a>')
        cuerpo = ''.join(tarjeta(n, slug) for n in sel[:60]) + f'<p><a href="/licitaciones/{slug}/">← Todas las licitaciones de salud en {e(nombre)}</a></p>'
        urls.append(pagina(f'/licitaciones/{slug}/{rub}/', f'Licitaciones {txt} en {nombre} hoy | Radar Salud',
                           f'Licitaciones públicas y alertas {txt} en {nombre}: hospitales y organismos de salud, fechas de apertura, montos y adjudicaciones. Para distribuidores de productos médicos.',
                           f'Licitaciones {txt} en {nombre}', f'{len(sel)} licitaciones, adjudicaciones y alertas {txt} en {e(nombre)}, actualizadas cada día hábil desde {e(portales)}.',
                           cuerpo, [('Radar Salud', '/'), ('Licitaciones', '/licitaciones/'), (nombre, f'/licitaciones/{slug}/'), (rub, None)]))

    # página del país
    cuerpo = (f'<div class="rubros">{"".join(chips)}</div>'
              + (f'<h2>Licitaciones con apertura próxima ({len(abiertas)})</h2>' + ''.join(tarjeta(n, slug) for n in abiertas) if abiertas else '')
              + f'<h2>Últimas licitaciones y adjudicaciones de salud en {e(nombre)}</h2>' + ''.join(tarjeta(n, slug) for n in [x for x in lic if x not in abiertas][:30])
              + f'<h2>Alertas sanitarias recientes</h2>' + ''.join(tarjeta(n, slug) for n in alertas))
    desc = (f'{frase}: licitaciones públicas de hospitales con fecha de apertura, adjudicaciones con precio y alertas del regulador. '
            f'Fuentes: {portales}. Para distribuidores e importadores de productos médicos.')
    urls.append(pagina(f'/licitaciones/{slug}/', f'{frase} hoy: hospitales, insumos médicos y dispositivos | Radar Salud', desc[:160],
                       frase, f'{len(abiertas)} licitaciones con apertura próxima y {len(lic)} licitaciones y adjudicaciones recientes, de {e(portales)}. Actualizado al {e(HOY)}.',
                       cuerpo, [('Radar Salud', '/'), ('Licitaciones', '/licitaciones/'), (nombre, None)],
                       {"@context": "https://schema.org", "@type": "CollectionPage", "name": frase, "url": f'{BASE}/licitaciones/{slug}/',
                        "about": "Licitaciones públicas de salud", "inLanguage": "es"}))
    indice.append((slug, nombre, frase, len(abiertas), len(lic)))

cuerpo = ''.join(f'<div class="item"><h3><a href="/licitaciones/{s}/">{e(f)}</a></h3><div class="meta">{a} con apertura próxima · {t} licitaciones y adjudicaciones recientes</div></div>'
                 for s, n, f, a, t in indice)
urls.append(pagina('/licitaciones/', 'Licitaciones de salud en Argentina, Brasil, Chile, España, Italia y México | Radar Salud',
                   'Licitaciones públicas de hospitales y alertas sanitarias en 6 países, para distribuidores e importadores de productos médicos. Cardiovascular, diabetes, imágenes, cirugía y más.',
                   'Licitaciones de salud por país', 'Licitaciones públicas de hospitales, adjudicaciones y alertas sanitarias, actualizadas cada día hábil.',
                   cuerpo, [('Radar Salud', '/'), ('Licitaciones', None)]))

todas = [BASE + '/', BASE + '/privacidad/', BASE + '/privacy/'] + urls
(SALIDA / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                    + ''.join(f'  <url><loc>{e(u)}</loc><lastmod>{HOY}</lastmod></url>\n' for u in todas) + '</urlset>\n', encoding='utf-8')
(SALIDA / 'urls.txt').write_text('\n'.join(todas) + '\n', encoding='utf-8')
print(len(todas), 'urls;', indice)

# llms.txt: resumen del sitio para asistentes de IA (https://llmstxt.org)
en_sitio = set(urls)
llms = ['# Radar Salud', '',
        '> App y sitio web con licitaciones públicas de salud, adjudicaciones con precios y alertas sanitarias de Argentina, Brasil, Chile, España, Italia y México, para empresas que venden a hospitales.', '',
        'Radar Salud (en App Store: "Radar Regulatorio de Salud") está hecho para distribuidores, importadores, fabricantes y laboratorios. Reúne datos de portales oficiales de compras y de reguladores (ANMAT, ANVISA, ISP, AEMPS, AIFA, Ministero della Salute y COFEPRIS). Especialidades: cardiovascular, diabetes, diagnóstico por imágenes, cirugía general y traumatología. Ofrece información, no asesoramiento legal: hay que verificar siempre el pliego y la norma oficial.', '',
        'English: Radar Salud tracks public healthcare tenders, contract awards with prices, and regulatory alerts in six countries for medical device and pharmaceutical suppliers.', '',
        '## Licitaciones y alertas por país', '']
for slug, suf, nombre, frase, portales in PAISES:
    llms.append(f'- [{nombre}]({BASE}/licitaciones/{slug}/): {frase}. Fuentes: {portales}')
llms += ['', '## Por especialidad', '']
for slug, suf, nombre, frase, portales in PAISES:
    for r, txt in RUBROS.items():
        u = f'{BASE}/licitaciones/{slug}/{r}/'
        if u in en_sitio:
            llms.append(f'- [{nombre}: licitaciones {txt}]({u})')
llms += ['', '## La app', '', f'- [Inicio]({BASE}/): qué hace, planes y contacto', f'- [Descargar en App Store]({APP})',
         '', '## Optional', '', f'- [Política de privacidad]({BASE}/privacidad/)', f'- [Mapa del sitio]({BASE}/sitemap.xml): todas las noticias y licitaciones', '']
(SALIDA / 'llms.txt').write_text('\n'.join(llms), encoding='utf-8')

# --- Ejemplos reales en la portada (pedido de Pablo 21/12/2026) ---
def _cargar(suf):
    d = json.load(open(REPO / f'noticias{suf}.json', encoding='utf-8'))['noticias']
    return sorted([n for n in d if n.get('rubro') != 'oncologia'], key=lambda n: n.get('fecha') or '', reverse=True)

def _es_cardio(n):
    return n.get('rubro') == 'cardiovascular' or any(l.get('rubro') == 'cardiovascular' for l in n.get('licitaciones') or [])

def _roja(suf):
    return next((n for n in _cargar(suf) if n.get('nivel') == 'rojo'), None)

def _cardio_abierta(suf):
    lic = [n for n in _cargar(suf) if es_licitacion(n) and _es_cardio(n)]
    abiertas = [n for n in lic if any(a >= HOY for a in aperturas(n))]
    return (abiertas[0], True) if abiertas else ((lic[0], False) if lic else (None, False))

def _tarjeta_ej(n, slug, pais, etiqueta, idioma):
    if not n:
        return ''
    t = (n.get('trad') or {}).get('en', {}) if idioma == 'en' else {}
    titulo = t.get('titulo') or n.get('titulo')
    resumen = t.get('resumen') or n.get('resumen') or ''
    col = NIVEL.get(n.get('nivel'), ('', '#1E63FF'))[1]
    ab = [a for a in aperturas(n) if a >= HOY]
    extra = (f' · {"Opening" if idioma == "en" else "Apertura"} {e(ab[0])}') if ab else ''
    return (f'<div class="item ejemplo" style="border-left-color:{col}"><div class="meta"><span class="chip" style="background:{col}">{e(etiqueta)}</span>'
            f'{e(pais)} · {e(n.get("fecha"))}{extra}</div><h3><a href="/licitaciones/{slug}/{e(n["id"])}/">{e(titulo)}</a></h3>'
            f'<p>{e(resumen[:220])}{"…" if len(resumen) > 220 else ""}</p></div>')

def _seccion_ej(idioma):
    mx, es_ = _roja('-mx'), _roja('-es')
    (ar, ar_ab), (br, br_ab) = _cardio_abierta(''), _cardio_abierta('-br')
    if idioma == 'en':
        roja, lic_ab, lic = 'RED ALERT', 'OPEN CARDIOVASCULAR TENDER', 'CARDIOVASCULAR TENDER'
        tit, sub = 'Real examples from today', 'The latest red alert in Mexico and Spain, and the latest open cardiovascular tender in Argentina and Brazil, straight from Radar.'
        nombres = ('Mexico', 'Spain', 'Argentina', 'Brazil')
    else:
        roja, lic_ab, lic = 'ALERTA ROJA', 'LICITACIÓN CARDIOVASCULAR ABIERTA', 'LICITACIÓN CARDIOVASCULAR'
        tit, sub = 'Ejemplos reales de hoy', 'La última alerta roja de México y España y la última licitación cardiovascular abierta de Argentina y Brasil, tal como las ve Radar.'
        nombres = ('México', 'España', 'Argentina', 'Brasil')
    tarjetas = (_tarjeta_ej(mx, 'mexico', nombres[0], roja, idioma) + _tarjeta_ej(es_, 'espana', nombres[1], roja, idioma)
                + _tarjeta_ej(ar, 'argentina', nombres[2], lic_ab if ar_ab else lic, idioma) + _tarjeta_ej(br, 'brasil', nombres[3], lic_ab if br_ab else lic, idioma))
    return (f'<section id="{"examples" if idioma == "en" else "ejemplos"}" class="ejemplos"><div class="ancho"><h2>{tit}</h2><p class="sub">{sub}</p>'
            f'<div class="grilla">{tarjetas}</div></div></section>')

portada = SALIDA / 'index.html'
if portada.exists():
    s = portada.read_text(encoding='utf-8')
    if '<!--EJEMPLOS_ES-->' in s:
        s = s.replace('<!--EJEMPLOS_ES-->', _seccion_ej('es')).replace('<!--EJEMPLOS_EN-->', _seccion_ej('en'))
        portada.write_text(s, encoding='utf-8')
        print('portada: ejemplos actualizados')
