#!/usr/bin/env node
/*
 * Genera las páginas estáticas indexables de Inversora (SEO) desde los datos
 * que ya viven en index.html (invFicha + investmentTaxonomy + investments).
 *
 * Uso:  node scripts/generar-paginas-seo.js
 *
 * Salida:
 *   activos/<slug>.html        170 fichas con contenido visible sin JS
 *   activos/index.html         índice de las 170 fichas por categoría
 *   categorias/<slug>.html     4 páginas de categoría
 *   glosario/<slug>.html       192 conceptos del glosario financiero
 *   glosario/index.html        índice de los 192 conceptos
 *   sitemap.xml                portada + índices + categorías + fichas + glosario
 *   robots.txt                 permite todo salvo /admin/ y enlaza el sitemap
 *
 * Regenerar tras cambiar el contenido de las fichas (fichas-contenido/*.json
 * embebido en index.html) o la taxonomía. Sin dependencias ni coste.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://inversora.onrender.com';
const TODAY = new Date().toISOString().slice(0, 10);

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
function extractJson(start, end) {
  const a = html.indexOf(start);
  if (a < 0) throw new Error('bloque no encontrado: ' + start);
  const from = a + start.length;
  const b = html.indexOf(end, from);
  if (b <= from) throw new Error('fin no encontrado: ' + start);
  return JSON.parse(html.slice(from, b));
}
const invFicha = extractJson('const invFicha=', ';\nwindow.invFicha');
const investments = extractJson('const investments=', ';\n');
const taxonomy = extractJson('const investmentTaxonomy=', ';\n');
const terms = extractJson('const terms=', '\n\nfunction scoreColor');

// Mismo slug que la SPA (window.invSlug) para que #/ficha/<slug> coincida.
const slug = name => String(name || '').toLocaleLowerCase('es').normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const trunc = (s, n) => {
  s = String(s).replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]+$/, '') + '…';
};

// Catálogo completo: taxonomía (137) + fichas detalladas extra (33) = 170.
const catalog = new Map(); // name -> {name, cat, sub}
for (const [cat, meta] of Object.entries(taxonomy))
  for (const [sub, names] of Object.entries(meta.subtypes))
    for (const name of names) catalog.set(name, { name, cat, sub });
const knownLower = new Set([...catalog.keys()].map(n => n.toLocaleLowerCase('es')));
for (const i of investments)
  if (!knownLower.has(i.name.toLocaleLowerCase('es')))
    catalog.set(i.name, { name: i.name, cat: i.cat, sub: i.catalogSubtype || i.cat });

const assets = [...catalog.values()];
if (assets.length !== 170) throw new Error('catálogo esperado 170, hay ' + assets.length);
for (const a of assets) {
  if (!invFicha[a.name]) throw new Error('sin contenido editorial: ' + a.name);
  a.slug = slug(a.name);
  a.url = `${SITE}/activos/${a.slug}.html`;
  a.c = invFicha[a.name];
}
const slugs = new Set(assets.map(a => a.slug));
if (slugs.size !== assets.length) throw new Error('slugs duplicados');

const CAT_COLOR = {
  'Mercados financieros': '#155eef',
  'Inmobiliario': '#12805c',
  'Empresas y negocios': '#6941c6',
  'Alternativos': '#b54708',
};
const LOGO_SVG = '<svg width="34" height="34" viewBox="0 0 512 512" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#155eef"/><stop offset="1" stop-color="#528bff"/></linearGradient></defs><rect width="512" height="512" rx="144" fill="url(#lg)"/><path d="M144 344 344 144M192 144h152v152" fill="none" stroke="#fff" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const CSS = `
:root{--bg:#f5f7fb;--card:#fff;--text:#101828;--muted:#475467;--line:#e4e7ec;--accent:#155eef;--navy:#10294e;--soft:#eef4ff}
*{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--bg);color:var(--text);line-height:1.65}
a{color:var(--accent)} .wrap{max-width:880px;margin:auto;padding:20px 20px 64px}
header.top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 16px;background:#ffffffed;border:1px solid var(--line);border-radius:20px;position:sticky;top:10px;z-index:5}
.brand{display:inline-flex;align-items:center;gap:9px;text-decoration:none;color:var(--navy);font-size:24px;font-weight:850;letter-spacing:-1px}
.brand b{color:var(--accent);font-weight:850}
nav.topnav{display:flex;gap:14px;font-size:14px;font-weight:700}nav.topnav a{color:var(--muted);text-decoration:none}nav.topnav a:hover{color:var(--accent)}
.crumbs{font-size:13px;color:var(--muted);margin:26px 2px 10px}.crumbs a{color:var(--muted)}
.hero{background:linear-gradient(135deg,var(--navy),#1d3a6b);color:#fff;border-radius:26px;padding:36px 32px;margin-bottom:20px}
.eyebrow{font-size:12px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#b2ccff}
h1{font-size:clamp(30px,5.4vw,46px);line-height:1.08;letter-spacing:-1.2px;margin:8px 0 12px}
.frase{font-size:18px;color:#dbe7ff;margin:0;max-width:42em}
.ctas{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.btn{display:inline-block;padding:13px 20px;border-radius:14px;font-weight:800;text-decoration:none;font-size:15px}
.btn.primary{background:linear-gradient(135deg,#155eef,#528bff);color:#fff}
.btn.ghost{background:#ffffff1a;color:#fff;border:1px solid #ffffff45}
section.card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:26px 28px;margin-bottom:16px}
h2{font-size:22px;letter-spacing:-.4px;margin:0 0 10px}h3{font-size:16px;margin:18px 0 6px}
p{margin:0 0 12px}.ejemplo{background:var(--soft);border:1px solid #d6e4ff;border-radius:16px;padding:16px 18px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:640px){.cols{grid-template-columns:1fr}nav.topnav{display:none}}
ul{margin:0;padding-left:20px}li{margin-bottom:8px}
.recuerda{background:linear-gradient(125deg,var(--navy),#155eef);color:#fff;border-radius:22px;padding:28px;margin-bottom:16px}
.recuerda p{font-size:20px;font-weight:750;margin:6px 0 0}
.rel{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:640px){.rel{grid-template-columns:1fr}}
.rel a{display:block;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px;text-decoration:none;color:var(--text)}
.rel a b{display:block;margin-bottom:4px}.rel a span{font-size:14px;color:var(--muted)}
footer{color:var(--muted);font-size:13px;margin-top:28px;border-top:1px solid var(--line);padding-top:18px}
.catdot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:7px}
.list{columns:2;column-gap:28px}@media(max-width:640px){.list{columns:1}}
.list li{break-inside:avoid;margin-bottom:7px}.list a{text-decoration:none}.list a:hover{text-decoration:underline}
`.trim();

function head({ title, description, canonical, type = 'article' }) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="Inversora">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/og-inversora.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}/og-inversora.png">
<meta name="theme-color" content="#155eef">
<link rel="icon" type="image/svg+xml" href="/icon-192.svg">
<style>${CSS}</style>`;
}

function chrome(body) {
  return `<body>
<div class="wrap">
<header class="top">
<a class="brand" href="/">${LOGO_SVG}<span>Invers<b>ora</b></span></a>
<nav class="topnav" aria-label="Principal">
<a href="/activos/">Activos</a>
<a href="/#/simulador">Simulador</a>
<a href="/#/comparador">Comparador</a>
<a href="/glosario/">Glosario</a>
<a href="/#/comunidad">Comunidad</a>
</nav>
</header>
${body}
<footer>
<p><strong>Inversora — Entiende tus inversiones.</strong> Plataforma española de educación financiera creada por Mario: 170 tipos de inversión explicados en lenguaje claro, con comparador, simulador adaptativo y comunidad.</p>
<p>Contenido educativo y orientativo. No constituye asesoramiento financiero, fiscal ni legal personalizado. Las inversiones conllevan riesgos, incluida la posible pérdida del capital. Contrasta costes e impuestos con la documentación oficial y tu situación personal.</p>
<p><a href="/">Inicio</a> · <a href="/activos/">Todas las fichas</a> · <a href="/#/simulador">Simulador</a> · <a href="/#/comparador">Comparador</a> · <a href="/glosario/">Glosario financiero</a> · <a href="/#/sobre-inversora">Sobre Inversora</a></p>
</footer>
</div>
</body>
</html>
`;
}

function related(a, n = 4) {
  const sameSub = assets.filter(x => x !== a && x.sub === a.sub);
  const sameCat = assets.filter(x => x !== a && x.cat === a.cat && x.sub !== a.sub);
  return [...sameSub, ...sameCat].slice(0, n);
}

// Título orientado a búsqueda, único por activo y sin pasarse de largo.
function assetTitle(a) {
  const full = `${a.name}: qué es, cómo genera dinero e impuestos | Inversora`;
  if (full.length <= 78) return full;
  const mid = `${a.name}: cómo funciona, costes e impuestos | Inversora`;
  return mid.length <= 78 ? mid : trunc(`${a.name} | Inversora`, 78);
}
function assetDescription(a) {
  return trunc(`${a.c.frase} ${a.c.flujo}`, 158);
}

function assetPage(a) {
  const title = assetTitle(a);
  const description = assetDescription(a);
  const rel = related(a);
  const faq = [
    [`¿Cómo genera dinero la inversión en ${a.name.toLocaleLowerCase('es')}?`, a.c.flujo],
    [`¿Qué impuestos se pagan al invertir en ${a.name.toLocaleLowerCase('es')} en España?`, a.c.impuesto],
    [`¿Cuánto cuesta invertir en ${a.name.toLocaleLowerCase('es')}?`, a.c.coste],
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: `${a.name}: qué es, cómo genera dinero, costes e impuestos en España`,
        description,
        inLanguage: 'es-ES',
        mainEntityOfPage: a.url,
        author: { '@type': 'Organization', name: 'Inversora', url: SITE + '/' },
        publisher: { '@type': 'Organization', name: 'Inversora', url: SITE + '/', logo: SITE + '/icon-512.svg' },
        about: a.name,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inversora', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: a.cat, item: `${SITE}/categorias/${slug(a.cat)}.html` },
          { '@type': 'ListItem', position: 3, name: a.name, item: a.url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(([q, ans]) => ({
          '@type': 'Question', name: q,
          acceptedAnswer: { '@type': 'Answer', text: ans },
        })),
      },
    ],
  };
  const body = `
<p class="crumbs"><a href="/">Inversora</a> › <a href="/categorias/${slug(a.cat)}.html">${esc(a.cat)}</a> › ${esc(a.sub)} › <strong>${esc(a.name)}</strong></p>
<main>
<div class="hero">
<div class="eyebrow"><span class="catdot" style="background:${CAT_COLOR[a.cat] || '#155eef'}"></span>${esc(a.cat)} · ${esc(a.sub)}</div>
<h1>${esc(a.name)}</h1>
<p class="frase">${esc(a.c.frase)}</p>
<div class="ctas">
<a class="btn primary" href="/#/simulador">Simular esta inversión</a>
<a class="btn ghost" href="/#/ficha/${a.slug}">Ver ficha interactiva</a>
<a class="btn ghost" href="/#/comparador">Comparar con otros activos</a>
</div>
</div>

<section class="card">
<h2>¿De dónde sale el dinero?</h2>
<p>${esc(a.c.flujo)}</p>
<div class="ejemplo"><h3>Con números, para verlo</h3><p>${esc(a.c.ejemplo)}</p></div>
</section>

<section class="card">
<h2>Lo que cuesta de verdad</h2>
<div class="cols">
<div><h3>Costes de entrar, mantener y salir</h3><p>${esc(a.c.coste)}</p></div>
<div><h3>Impuestos en España</h3><p>${esc(a.c.impuesto)}</p></div>
</div>
</section>

<section class="card">
<h2>¿Es para ti?</h2>
<div class="cols">
<div><h3>Encaja si…</h3><p>${esc(a.c.encaja)}</p></div>
<div><h3>No encaja si…</h3><p>${esc(a.c.no)}</p></div>
</div>
</section>

<section class="card">
<h2>Errores que salen caros</h2>
<ul>${a.c.errores.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
</section>

<div class="recuerda">
<div class="eyebrow">La frase que debes recordar</div>
<p>${esc(a.c.recuerda)}</p>
<div class="ctas">
<a class="btn primary" href="/#/simulador">Simularlo con mi dinero</a>
<a class="btn ghost" href="/#/comunidad">Preguntar en la comunidad</a>
</div>
</div>

<section class="card">
<h2>Preguntas frecuentes sobre ${esc(a.name.toLocaleLowerCase('es'))}</h2>
${faq.map(([q, ans]) => `<h3>${esc(q)}</h3><p>${esc(ans)}</p>`).join('\n')}
</section>

<h2 style="margin:26px 2px 12px">Sigue explorando</h2>
<div class="rel">
${rel.map(r => `<a href="/activos/${r.slug}.html"><b>${esc(r.name)}</b><span>${esc(trunc(r.c.frase, 110))}</span></a>`).join('\n')}
</div>
</main>`;
  return head({ title, description, canonical: a.url }) +
    `\n<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 1)}\n</script>\n</head>\n` +
    chrome(body);
}

function categoryPage(cat) {
  const list = assets.filter(a => a.cat === cat);
  const meta = taxonomy[cat] || {};
  const title = `Inversión en ${cat.toLocaleLowerCase('es')}: ${list.length} tipos explicados | Inversora`;
  const description = trunc(`${meta.short || ''} Fichas claras de ${list.length} activos de ${cat.toLocaleLowerCase('es')}: cómo generan dinero, costes e impuestos en España, con simulador y comparador.`, 158);
  const subs = [...new Set(list.map(a => a.sub))];
  const body = `
<p class="crumbs"><a href="/">Inversora</a> › <a href="/activos/">Activos</a> › <strong>${esc(cat)}</strong></p>
<main>
<div class="hero">
<div class="eyebrow">Categoría de inversión</div>
<h1>${esc(cat)}</h1>
<p class="frase">${esc(meta.short || '')}</p>
<div class="ctas"><a class="btn primary" href="/#/explorar">Explorar en la web</a><a class="btn ghost" href="/#/simulador">Abrir el simulador</a></div>
</div>
${subs.map(sub => `
<section class="card">
<h2>${esc(sub)}</h2>
<ul class="list">
${list.filter(a => a.sub === sub).map(a => `<li><a href="/activos/${a.slug}.html">${esc(a.name)}</a></li>`).join('\n')}
</ul>
</section>`).join('\n')}
</main>`;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: title, description, inLanguage: 'es-ES',
    url: `${SITE}/categorias/${slug(cat)}.html`,
    isPartOf: { '@type': 'WebSite', name: 'Inversora', url: SITE + '/' },
  };
  return head({ title, description, canonical: `${SITE}/categorias/${slug(cat)}.html`, type: 'website' }) +
    `\n<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 1)}\n</script>\n</head>\n` +
    chrome(body);
}

function indexPage() {
  const title = '170 tipos de inversión explicados en lenguaje claro | Inversora';
  const description = 'Todas las fichas de Inversora: mercados financieros, inmobiliario, empresas y alternativos. Cómo genera dinero cada activo, sus costes y sus impuestos en España.';
  const cats = Object.keys(taxonomy);
  const body = `
<p class="crumbs"><a href="/">Inversora</a> › <strong>Activos</strong></p>
<main>
<div class="hero">
<div class="eyebrow">Catálogo completo</div>
<h1>170 tipos de inversión, explicados sin jerga</h1>
<p class="frase">Entiende cómo genera dinero cada activo, lo que cuesta de verdad y qué impuestos pagas en España antes de poner tu dinero.</p>
<div class="ctas"><a class="btn primary" href="/#/explorar">Explorar con filtros</a><a class="btn ghost" href="/#/simulador">Simular una inversión</a><a class="btn ghost" href="/#/comparador">Comparar activos</a></div>
</div>
${cats.map(cat => `
<section class="card">
<h2><span class="catdot" style="background:${CAT_COLOR[cat]}"></span><a href="/categorias/${slug(cat)}.html" style="color:inherit;text-decoration:none">${esc(cat)}</a></h2>
<p>${esc(taxonomy[cat].short || '')}</p>
<ul class="list">
${assets.filter(a => a.cat === cat).map(a => `<li><a href="/activos/${a.slug}.html">${esc(a.name)}</a></li>`).join('\n')}
</ul>
</section>`).join('\n')}
</main>`;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: title, description, inLanguage: 'es-ES', url: SITE + '/activos/',
    isPartOf: { '@type': 'WebSite', name: 'Inversora', url: SITE + '/' },
  };
  return head({ title, description, canonical: SITE + '/activos/', type: 'website' }) +
    `\n<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 1)}\n</script>\n</head>\n` +
    chrome(body);
}

// --- Glosario financiero indexable (192 conceptos) ---
// Hasta ahora el glosario solo vivía tras la ruta #/glosario de la SPA, que
// los buscadores no indexan como páginas. Cada concepto pasa a tener su URL
// /glosario/<slug>.html para búsquedas tipo «qué es el cash flow» o
// «qué significa TER», enlazada con conceptos y fichas relacionadas.
if (terms.length !== 192) throw new Error('glosario esperado 192, hay ' + terms.length);
const glossary = terms.map(([name, def]) => ({
  name, def, slug: slug(name), url: `${SITE}/glosario/${slug(name)}.html`,
}));
if (new Set(glossary.map(t => t.slug)).size !== glossary.length)
  throw new Error('slugs de glosario duplicados');

const STOP = new Set(('de la el los las un una unos unas y o en a con sin por para del al es se su sus que como mas más ' +
  'cuando donde este esta esto entre sobre desde hasta también muy ya no si lo le les te tu tus mi mis ' +
  'inversión inversiones invertir dinero activo activos ejemplo').split(' '));
const words = s => new Set(String(s).toLocaleLowerCase('es').normalize('NFD')
  .replace(/[̀-ͯ]/g, '').split(/[^a-z0-9%]+/)
  .filter(w => w.length > 2 && !STOP.has(w)));
for (const t of glossary) { t.w = words(t.name + ' ' + t.def); t.nw = words(t.name); }
for (const a of assets) { a.w = words(a.name + ' ' + a.c.frase); a.nw = words(a.name); }
const overlap = (x, y) => { let n = 0; for (const w of x) if (y.has(w)) n++; return n; };

function relatedTerms(t, n = 6) {
  return glossary.filter(x => x !== t)
    .map(x => ({ x, s: overlap(t.w, x.w) + (x.name.split(' ')[0] === t.name.split(' ')[0] ? 2 : 0) }))
    .sort((p, q) => q.s - p.s || p.x.name.localeCompare(q.x.name, 'es'))
    .slice(0, n).map(r => r.x);
}
function relatedAssetsForTerm(t, n = 4) {
  return assets.map(a => ({ a, s: overlap(t.w, a.w) + 3 * overlap(t.nw, a.nw) + 2 * overlap(t.nw, a.w) }))
    .sort((p, q) => q.s - p.s || p.a.name.localeCompare(q.a.name, 'es'))
    .slice(0, n).map(r => r.a);
}

// Siglas (TER, ROI, ETF…) conservan mayúsculas; el resto va en minúscula.
const termDisplay = t => /^[A-ZÁÉÍÓÚÑ0-9 /()-]+$/.test(t.name) ? t.name : t.name.toLocaleLowerCase('es');
function termTitle(t) {
  const full = `¿Qué es ${termDisplay(t)}? Definición clara | Inversora`;
  return full.length <= 78 ? full : trunc(`¿Qué es ${t.name}? | Inversora`, 78);
}

function termPage(t) {
  const title = termTitle(t);
  const description = trunc(t.def, 158);
  const relT = relatedTerms(t);
  const relA = relatedAssetsForTerm(t);
  const [defMain, defExample] = t.def.split(/\s*Ejemplo:\s*/);
  const faq = [
    [`¿Qué es ${termDisplay(t)}?`, t.def],
    [`¿Dónde se usa el concepto de ${termDisplay(t)} al invertir?`,
     `En Inversora lo verás aplicado en fichas como ${relA.map(a => a.name.toLocaleLowerCase('es')).join(', ')}, donde cada activo explica cómo genera dinero, sus costes y sus impuestos en España con números.`],
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'DefinedTerm',
        name: t.name,
        description: t.def,
        inLanguage: 'es-ES',
        url: t.url,
        inDefinedTermSet: {
          '@type': 'DefinedTermSet',
          name: 'Glosario financiero de Inversora',
          url: SITE + '/glosario/',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inversora', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: 'Glosario financiero', item: SITE + '/glosario/' },
          { '@type': 'ListItem', position: 3, name: t.name, item: t.url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(([q, ans]) => ({
          '@type': 'Question', name: q,
          acceptedAnswer: { '@type': 'Answer', text: ans },
        })),
      },
    ],
  };
  const body = `
<p class="crumbs"><a href="/">Inversora</a> › <a href="/glosario/">Glosario financiero</a> › <strong>${esc(t.name)}</strong></p>
<main>
<div class="hero">
<div class="eyebrow">Glosario financiero · Entiende tus inversiones</div>
<h1>¿Qué es ${esc(termDisplay(t))}?</h1>
<p class="frase">${esc(defMain.trim())}</p>
<div class="ctas">
<a class="btn primary" href="/activos/">Ver las 170 fichas de activos</a>
<a class="btn ghost" href="/#/simulador">Abrir el simulador</a>
<a class="btn ghost" href="/glosario/">Todo el glosario</a>
</div>
</div>

<section class="card">
<h2>${esc(t.name)}, en lenguaje claro</h2>
<p>${esc(defMain.trim())}</p>
${defExample ? `<div class="ejemplo"><h3>Con un ejemplo</h3><p>${esc(defExample.trim())}</p></div>` : ''}
<p>Este concepto forma parte del glosario financiero de Inversora, con 192 términos explicados sin jerga para entender cómo genera dinero cada inversión, lo que cuesta de verdad y qué impuestos pagas en España.</p>
</section>

<section class="card">
<h2>Conceptos relacionados</h2>
<ul>
${relT.map(r => `<li><a href="/glosario/${r.slug}.html"><strong>${esc(r.name)}</strong></a>: ${esc(trunc(r.def, 130))}</li>`).join('\n')}
</ul>
</section>

<h2 style="margin:26px 2px 12px">Fichas donde se aplica</h2>
<div class="rel">
${relA.map(r => `<a href="/activos/${r.slug}.html"><b>${esc(r.name)}</b><span>${esc(trunc(r.c.frase, 110))}</span></a>`).join('\n')}
</div>

<section class="card" style="margin-top:16px">
<h2>Preguntas frecuentes</h2>
${faq.map(([q, ans]) => `<h3>${esc(q)}</h3><p>${esc(ans)}</p>`).join('\n')}
</section>
</main>`;
  return head({ title, description, canonical: t.url }) +
    `\n<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 1)}\n</script>\n</head>\n` +
    chrome(body);
}

function glossaryIndexPage() {
  const title = 'Glosario financiero: 192 conceptos de inversión explicados | Inversora';
  const description = 'Diccionario financiero en lenguaje claro: rentabilidad, cash flow, TER, diversificación y 188 conceptos más, con ejemplos y enlaces a las fichas de cada activo.';
  const letters = [...new Set(glossary.map(t =>
    t.name.normalize('NFD').replace(/[̀-ͯ]/g, '')[0].toUpperCase()))].sort();
  const body = `
<p class="crumbs"><a href="/">Inversora</a> › <strong>Glosario financiero</strong></p>
<main>
<div class="hero">
<div class="eyebrow">Diccionario de inversión</div>
<h1>Glosario financiero: 192 conceptos sin jerga</h1>
<p class="frase">Qué significa cada término que te encuentras al invertir, explicado en lenguaje claro y con ejemplos en euros.</p>
<div class="ctas"><a class="btn primary" href="/activos/">Ver las 170 fichas de activos</a><a class="btn ghost" href="/#/simulador">Abrir el simulador</a><a class="btn ghost" href="/#/comparador">Comparar activos</a></div>
</div>
${letters.map(letter => `
<section class="card">
<h2>${esc(letter)}</h2>
<ul class="list">
${glossary.filter(t => t.name.normalize('NFD').replace(/[̀-ͯ]/g, '')[0].toUpperCase() === letter)
  .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  .map(t => `<li><a href="/glosario/${t.slug}.html">${esc(t.name)}</a></li>`).join('\n')}
</ul>
</section>`).join('\n')}
</main>`;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'DefinedTermSet',
    name: 'Glosario financiero de Inversora', description, inLanguage: 'es-ES',
    url: SITE + '/glosario/',
    hasDefinedTerm: glossary.map(t => ({ '@type': 'DefinedTerm', name: t.name, url: t.url })),
  };
  return head({ title, description, canonical: SITE + '/glosario/', type: 'website' }) +
    `\n<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 1)}\n</script>\n</head>\n` +
    chrome(body);
}

// --- Escribir salida ---
fs.mkdirSync(path.join(ROOT, 'activos'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'categorias'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'glosario'), { recursive: true });

const titles = new Set(), descriptions = new Set();
for (const a of assets) {
  const t = assetTitle(a), d = assetDescription(a);
  if (titles.has(t)) throw new Error('title duplicado: ' + t);
  if (descriptions.has(d)) throw new Error('description duplicada: ' + a.name);
  titles.add(t); descriptions.add(d);
  fs.writeFileSync(path.join(ROOT, 'activos', a.slug + '.html'), assetPage(a));
}
fs.writeFileSync(path.join(ROOT, 'activos', 'index.html'), indexPage());
const cats = Object.keys(taxonomy);
for (const cat of cats)
  fs.writeFileSync(path.join(ROOT, 'categorias', slug(cat) + '.html'), categoryPage(cat));

const termTitles = new Set(), termDescs = new Set();
for (const t of glossary) {
  const tt = termTitle(t), td = trunc(t.def, 158);
  if (termTitles.has(tt)) throw new Error('title de glosario duplicado: ' + tt);
  if (termDescs.has(td)) throw new Error('description de glosario duplicada: ' + t.name);
  termTitles.add(tt); termDescs.add(td);
  fs.writeFileSync(path.join(ROOT, 'glosario', t.slug + '.html'), termPage(t));
}
fs.writeFileSync(path.join(ROOT, 'glosario', 'index.html'), glossaryIndexPage());

const urls = [
  { loc: SITE + '/', priority: '1.0' },
  { loc: SITE + '/activos/', priority: '0.9' },
  { loc: SITE + '/glosario/', priority: '0.9' },
  ...cats.map(c => ({ loc: `${SITE}/categorias/${slug(c)}.html`, priority: '0.8' })),
  ...assets.map(a => ({ loc: a.url, priority: '0.7' })),
  ...glossary.map(t => ({ loc: t.url, priority: '0.6' })),
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(ROOT, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`OK: ${assets.length} fichas en activos/, ${glossary.length} conceptos en glosario/, índices, ${cats.length} categorías, sitemap con ${urls.length} URLs, robots.txt.`);
