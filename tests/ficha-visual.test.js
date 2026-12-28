const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sim = fs.readFileSync(path.join(root, 'simulator-ui.js'), 'utf8');

const LOGO = '<svg viewBox="0 0 512 512" role="img" aria-hidden="true" focusable="false"><defs><linearGradient id="invLogoGrad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#155eef"/><stop offset="1" stop-color="#528bff"/></linearGradient></defs><rect width="512" height="512" rx="144" fill="url(#invLogoGrad)"/><path d="M144 344 344 144M192 144h152v152" fill="none" stroke="#fff" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/></svg>';

test('logo canónico idéntico en cabecera web e impresión (ficha y simulación)', () => {
  assert.ok(html.includes(LOGO), 'cabecera/impresión de ficha usan el SVG canónico');
  assert.ok(sim.includes(LOGO), 'impresión A4 (brandHead) usa el mismo SVG, no el glifo de fuente');
  assert.ok(!sim.includes('<i>↗</i>'), 'fuera la flecha de fuente en impresión');
  // Ninguna regla CSS pinta un segundo icono: ni en escritorio ni en las
  // media queries móviles (los <style> del cuerpo reactivaban .logo:before
  // con !important y ganaban a la anulación anterior en móvil).
  assert.ok(!/\.logo\s*::?before/.test(html), 'sin reglas .logo:before en ningún ancho');
  assert.ok(!/inv-sidebar-brand\s*::?before/.test(html), 'sin reglas de icono en el menú lateral');
  const header = html.slice(html.indexOf('<header class="inv-header">'), html.indexOf('</header>'));
  assert.equal((header.match(/class="brand-mark"/g) || []).length, 1, 'un solo logo en la cabecera');
  const sidebar = html.slice(html.indexOf('id="invSidebar"'), html.indexOf('</aside>'));
  assert.equal((sidebar.match(/class="brand-mark"/g) || []).length, 1, 'un solo logo en el menú lateral');
  assert.ok(html.includes('http-equiv="Cache-Control" content="no-cache, must-revalidate"'), 'revalidación de caché sin coste');
  assert.ok(!/serviceWorker/.test(html), 'sin service worker que cachee index.html');
  assert.ok(html.includes('Invers<span>ora</span>'), 'wordmark Invers + ora');
});

test('botones de la banda azul de la ficha legibles al pasar el cursor', () => {
  // La regla general de hover pinta fondo casi blanco; sin la excepción de
  // .ra-remember el texto blanco de Compartir/Imprimir quedaba invisible.
  assert.ok(html.includes('.ra-detail .ra-remember .asset-print-btn:hover{background:#ffffff33!important;color:#fff!important'),
    'hover en banda azul mantiene texto blanco sobre fondo translúcido');
});

test('colores de impresión exactos', () => {
  assert.ok(html.includes('-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important'));
  assert.ok(sim.includes('-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important'));
  assert.ok(sim.includes('color:#10294e') && sim.includes('.logo .brand-word span{color:#155eef}'));
});

test('ficha visual: categoría, medidores con barra, ejemplo con mini-barras y relacionados', () => {
  for (const token of ['ra-cat-', 'catIcon', 'ra-meter-bar', 'ra-example-viz', 'ra-related-grid', 'Sigue explorando']) {
    assert.ok(html.includes(token), token);
  }
  assert.ok(html.includes('@media(max-width:650px)'), 'móvil');
  assert.ok(html.includes('@media(min-width:1100px)'), 'escritorio');
  assert.ok(html.includes('prefers-reduced-motion:reduce'), 'reduced-motion');
  assert.ok(html.includes(':focus-visible'), 'foco accesible');
});

test('menú de perfil sin «Cerrar sesión» cuando no hay sesión e iconos que renderizan', () => {
  // .profile-dropdown button{display:flex} anulaba el [hidden] del botón de
  // cerrar sesión y se veía sin sesión iniciada (revisión 28-12-2026).
  assert.ok(html.includes('.profile-dropdown button[hidden]{display:none!important}'));
  assert.ok(html.includes('id="invProfileLogout"'), 'el botón sigue existiendo para cuando hay sesión');
  // ⌕ y ⎙ salían como caja vacía □ en navegadores sin ese glifo.
  assert.ok(!html.includes('⌕'), 'sin glifo de lupa que no renderiza');
  assert.ok(!html.includes('⎙'), 'sin glifo de impresora que no renderiza');
});
