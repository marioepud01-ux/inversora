const test=require('node:test');const assert=require('node:assert/strict');
global.window=global;global.document={readyState:'loading',addEventListener(){},getElementById:()=>null,querySelector:()=>null};
require('../simulator-ui.js');
const A=global.InversoraAdaptive;
test('modo según jerarquía Inversora',()=>{
 assert.equal(A.modeFor({name:'Fondos indexados',cat:'Mercados financieros'}),'financial');
 assert.equal(A.modeFor({name:'Viviendas',cat:'Inmobiliario'}),'rental-home');
 assert.equal(A.modeFor({name:'Plazas de garaje',cat:'Inmobiliario'}),'rental-other');
 assert.equal(A.modeFor({name:'Hostelería',cat:'Empresas y negocios'}),'business');
});
test('fondo: impuesto base del ahorro',()=>{
 const r=A.calculate('financial',{initial:10000,monthly:300,grossReturn:6,annualCost:0.3,entryCost:0,exitCost:0,years:15});
 assert.ok(r.final>r.contributed&&r.taxes>0&&/base del ahorro/.test(r.taxNote));
});
test('regresión: rentabilidad «5.50» del input no se convierte en 550 %',()=>{
 const values={netManualRate:'5.50',netCapital:'10000',netMonthly:'300',netYears:'15'};
 const prev=global.document.getElementById;
 global.document.getElementById=id=>({value:values[id]??''});
 try{
  const p=A.defaultsFor(null,'financial');
  assert.equal(p.grossReturn,5.5);
  const r=A.calculate('financial',p);
  assert.ok(r.final>r.contributed&&r.final<120000,`valor final coherente: ${r.final}`);
 }finally{global.document.getElementById=prev}
});
test('vivienda: reducción alquiler y flujo',()=>{
 const base={price:180000,purchaseCosts:10,mortgagePct:70,mortgageRate:3.2,mortgageYears:25,rent:850,vacancyMonths:1,expenses:2400,rentGrowth:2,appreciation:2.5,marginal:30,saleCosts:3,years:15};
 const withRed=A.calculate('rental-home',{...base,reduction:50});
 const noRed=A.calculate('rental-home',{...base,reduction:0});
 assert.ok(withRed.taxes<noRed.taxes&&Number.isFinite(withRed.annualCashflow));
});
test('garaje: sin reducción, flujo positivo con supuestos tipo',()=>{
 const r=A.calculate('rental-other',{price:18000,purchaseCosts:10,mortgagePct:0,mortgageRate:3.2,mortgageYears:15,rent:90,vacancyMonths:1,expenses:300,rentGrowth:2,appreciation:2,marginal:30,reduction:0,saleCosts:3,years:10});
 assert.ok(r.annualCashflow>0&&/sin la reducción/.test(r.taxNote));
});
test('bar/negocio: beneficio, impuesto actividad y payback',()=>{
 const r=A.calculate('business',{initial:80000,revenue:12000,costs:10500,growth:3,taxRate:25,exitMultiple:3,years:10});
 assert.equal(Math.round(r.annualCashflow),13500);assert.ok(r.taxes>0&&r.final>r.contributed);
});
test('alternativo y propiedad sin alquiler: valores finitos',()=>{
 const alt=A.calculate('alternative',{price:10000,annualCosts:100,appreciation:3,saleCosts:5,years:10});
 const prop=A.calculate('property',{price:60000,purchaseCosts:10,expenses:600,appreciation:2.5,saleCosts:3,years:10});
 assert.ok(Number.isFinite(alt.final)&&alt.final>0);
 assert.ok(Number.isFinite(prop.final)&&prop.final>0);
});
test('enlace compartido: codificación ida y vuelta',()=>{
 const payload={asset:'Plazas de garaje',mode:'rental-other',params:{price:18000,rent:90}};
 const enc=encodeURIComponent(Buffer.from(JSON.stringify(payload),'utf8').toString('base64'));
 const dec=JSON.parse(Buffer.from(decodeURIComponent(enc),'base64').toString('utf8'));
 assert.deepEqual(dec,payload);
});
test('revisión 2026-12-26: base general no muestra impuestos a 0 y gráficos/tarjetas no se salen',()=>{
 const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
 const ui=fs.readFileSync(path.join(root,'simulator-ui.js'),'utf8');
 const css=fs.readFileSync(path.join(root,'simulator-net.css'),'utf8');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(ui,/general\|\|!savings\?'30':''/,'marginal orientativo 30 % en base general');
 assert.match(ui,/\.inv-ad-chart\{[^}]*overflow:hidden/);
 assert.doesNotMatch(css,/\.net-sim-chart\{[^}]*overflow:visible/);
 assert.doesNotMatch(css,/#netInteractiveChart\{[^}]*overflow:visible/);
 const pathRule=html.indexOf('.investment-card .inv-card-path{display:block;margin:0 54px 9px 0;');
 assert.ok(pathRule>=0&&pathRule<html.indexOf('</head>'),'la regla de la categoría está en el CSS principal, no en una plantilla de impresión');
});
