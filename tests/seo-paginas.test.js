const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function extractJson(start, end) {
  const a = html.indexOf(start);
  assert.ok(a >= 0, `bloque ${start}`);
  const from = a + start.length;
  const b = html.indexOf(end, from);
  assert.ok(b > from, `fin de ${start}`);
  return JSON.parse(html.slice(from, b));
}
const invFicha = extractJson('const invFicha=', ';\nwindow.invFicha');
// Mismo slug que la SPA (window.invSlug).
const slug = name => String(name || '').toLocaleLowerCase('es').normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const names = Object.keys(invFicha);
const pages = names.map(name => {
  const file = path.join(ROOT, 'activos', slug(name) + '.html');
  assert.ok(fs.existsSync(file), `existe activos/${slug(name)}.html`);
  return { name, file, src: fs.readFileSync(file, 'utf8') };
});

test('SEO: 170 páginas estáticas, una por activo', () => {
  assert.equal(names.length, 170);
  const files = fs.readdirSync(path.join(ROOT, 'activos')).filter(f => f.endsWith('.html'));
  assert.equal(files.length, 171); // 170 fichas + index.html
  assert.ok(fs.existsSync(path.join(ROOT, 'activos', 'index.html')));
  for (const c of ['mercados-financieros', 'inmobiliario', 'empresas-y-negocios', 'alternativos'])
    assert.ok(fs.existsSync(path.join(ROOT, 'categorias', c + '.html')), c);
});

test('SEO: title y meta description únicos y orientados a búsqueda', () => {
  const titles = new Set(), descs = new Set();
  for (const { name, src } of pages) {
    const t = src.match(/<title>([^<]+)<\/title>/)[1];
    const d = src.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(t.includes(name.split(' (')[0].slice(0, 24)) || t.length > 20, `${name}: title con el activo`);
    assert.ok(t.endsWith('| Inversora'), `${name}: title con marca`);
    assert.ok(t.length <= 82, `${name}: title no excesivo (${t.length})`);
    assert.ok(d.length >= 60 && d.length <= 165, `${name}: description ${d.length} caracteres`);
    assert.ok(!titles.has(t), `title duplicado: ${t}`); titles.add(t);
    assert.ok(!descs.has(d), `description duplicada: ${name}`); descs.add(d);
  }
});

test('SEO: cada ficha con H1, canonical, OG, JSON-LD y contenido sin JS', () => {
  for (const { name, src } of pages) {
    const s = slug(name);
    assert.ok(src.includes(`<h1>${esc(name)}</h1>`), `${name}: H1`);
    assert.ok(src.includes(`<link rel="canonical" href="https://inversora.onrender.com/activos/${s}.html">`), `${name}: canonical`);
    assert.ok(src.includes('property="og:image" content="https://inversora.onrender.com/og-inversora.png"'), `${name}: og:image`);
    assert.ok(src.includes('<html lang="es">'), `${name}: lang`);
    const ld = JSON.parse(src.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const types = ld['@graph'].map(x => x['@type']);
    assert.deepEqual(types, ['Article', 'BreadcrumbList', 'FAQPage'], `${name}: JSON-LD`);
    const c = invFicha[name];
    for (const f of ['frase', 'flujo', 'ejemplo', 'coste', 'impuesto', 'encaja', 'no', 'recuerda'])
      assert.ok(src.includes(esc(c[f])), `${name}.${f} visible sin JS`);
    // Enlaces internos a la web interactiva y a relacionados estáticos.
    assert.ok(src.includes('href="/#/simulador"'), `${name}: CTA simulador`);
    assert.ok(src.includes(`href="/#/ficha/${s}"`), `${name}: CTA ficha interactiva`);
    assert.ok((src.match(/href="\/activos\/[a-z0-9-]+\.html"/g) || []).length >= 4, `${name}: relacionados`);
  }
});

test('SEO: sitemap con 369 URLs y robots correcto', () => {
  const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.equal(locs.length, 369); // portada + 2 índices + 4 categorías + 170 fichas + 192 conceptos
  assert.equal(new Set(locs).size, 369);
  assert.ok(locs.includes('https://inversora.onrender.com/'));
  assert.ok(locs.includes('https://inversora.onrender.com/activos/'));
  assert.ok(locs.includes('https://inversora.onrender.com/glosario/'));
  for (const name of names)
    assert.ok(locs.includes(`https://inversora.onrender.com/activos/${slug(name)}.html`), `sitemap: ${name}`);
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert.ok(robots.includes('Sitemap: https://inversora.onrender.com/sitemap.xml'));
  assert.ok(robots.includes('Disallow: /admin/'));
});

test('SEO: portada con OG imagen, fundador y enlaces internos', () => {
  assert.ok(html.includes('<title>Inversora — Entiende tus inversiones'));
  assert.ok(html.includes('property="og:image" content="https://inversora.onrender.com/og-inversora.png"'));
  assert.ok(html.includes('"founder": {"@type": "Person", "name": "Mario"}'));
  assert.ok(html.includes('href="/activos/"'), 'enlace interno a las fichas estáticas');
  assert.ok(html.includes('href="/glosario/"'), 'enlace interno al glosario estático');
  assert.ok(fs.existsSync(path.join(ROOT, 'og-inversora.png')));
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts', 'generar-paginas-seo.js')), 'generador reproducible');
});

test('SEO: glosario con 192 conceptos indexables, uno por término', () => {
  const terms = extractJson('const terms=', '\n\nfunction scoreColor');
  assert.equal(terms.length, 192);
  const files = fs.readdirSync(path.join(ROOT, 'glosario')).filter(f => f.endsWith('.html'));
  assert.equal(files.length, 193); // 192 conceptos + index.html
  const titles = new Set(), descs = new Set();
  const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  for (const [name, def] of terms) {
    const s = slug(name);
    const file = path.join(ROOT, 'glosario', s + '.html');
    assert.ok(fs.existsSync(file), `existe glosario/${s}.html`);
    const src = fs.readFileSync(file, 'utf8');
    const t = src.match(/<title>([^<]+)<\/title>/)[1];
    const d = src.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(t.endsWith('| Inversora'), `${name}: title con marca`);
    assert.ok(!titles.has(t), `title duplicado: ${t}`); titles.add(t);
    assert.ok(d.length >= 60 && d.length <= 165, `${name}: description ${d.length}`);
    assert.ok(!descs.has(d), `description duplicada: ${name}`); descs.add(d);
    assert.ok(src.includes(`<link rel="canonical" href="https://inversora.onrender.com/glosario/${s}.html">`), `${name}: canonical`);
    assert.ok(src.includes(esc(def.split(/\s*Ejemplo:\s*/)[0].trim())), `${name}: definición visible sin JS`);
    const ld = JSON.parse(src.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.deepEqual(ld['@graph'].map(x => x['@type']),
      ['DefinedTerm', 'BreadcrumbList', 'FAQPage'], `${name}: JSON-LD`);
    assert.ok((src.match(/href="\/glosario\/[a-z0-9-]+\.html"/g) || []).length >= 6, `${name}: conceptos relacionados`);
    assert.ok((src.match(/href="\/activos\/[a-z0-9-]+\.html"/g) || []).length >= 4, `${name}: fichas relacionadas`);
    assert.ok(sm.includes(`<loc>https://inversora.onrender.com/glosario/${s}.html</loc>`), `sitemap: ${name}`);
  }
  const index = fs.readFileSync(path.join(ROOT, 'glosario', 'index.html'), 'utf8');
  assert.ok(index.includes('192 conceptos'), 'índice del glosario');
  for (const [name] of terms)
    assert.ok(index.includes(`href="/glosario/${slug(name)}.html"`), `índice enlaza ${name}`);
});
