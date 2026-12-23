import test from 'node:test';
import assert from 'node:assert/strict';
import * as b from '../src/lib/busqueda.js';
import { normalizarHiperber } from '../src/api/hiperber.js';
import { normalizarMercadona } from '../src/api/mercadona.js';

let n = 0;
const H = (name, brand, precio, porUnidad, tipo = '') => normalizarHiperber({ id: ++n, productData: { name, brand: { name: brand } }, priceData: { unitPriceUnitType: tipo, prices: [{ id: 'PRICE', value: { centAmount: precio, centUnitAmount: porUnidad } }] } });
const M = (display_name, precio, ref, fmt, unit_size, size_format, brand = 'Hacendado') => normalizarMercadona({ id: ++n, display_name, brand, price_instructions: { unit_price: String(precio), reference_price: String(ref), reference_format: fmt, unit_size, size_format } });

const leches = [
  H('Turrón Crujiente de Chocolate con Leche Frozen 215G', 'LACASITOS', 3.59, 16.7, 'KG'),
  H('Zumo de Frutas con Leche y Proteínas 33CL', 'DON SIMÓN', 1, 3.03, 'LT'),
  H('Leche Semidesnatada', 'ASTURIANA', 1.09, 1.09, 'LT'),
  H('Leche Entera 1L', 'ASTURIANA', 1.24, 1.24, 'LT'),
  H('Pan de Leche 60G', '', 0.25, 0.25, ' '),
  H('Batido Cacao 90 Leche 6 x 200ML', 'ALTEZA', 1.75, 1.46, 'LT'),
  M('Leche semidesnatada Hacendado', 4.98, 0.83, 'L', 6, 'l'),
  M('Leche semidesnatada Hacendado', 0.83, 0.83, 'L', 1, 'l'),
  M('Leche entera Hacendado', 0.96, 0.96, 'L', 1, 'l'),
  M('Leche desnatada Hacendado', 0.81, 0.81, 'L', 1, 'l')
];

test('«leche» devuelve leche y aparta lo que solo la menciona', () => {
  const { principales, menciones } = b.clasificar(leches, 'leche');
  assert.ok(principales.every((p) => p.nombre.startsWith('Leche')));
  assert.equal(principales.length, 6);
  assert.equal(menciones.length, 4);
});

test('el precio por kilo mal publicado se recalcula', () => {
  const pan = leches[4];
  assert.equal(pan.unidad, 'kg');
  assert.equal(pan.precioUnidad, 4.167);
  assert.equal(pan.nombre, 'Pan de Leche');
  const barrita = H('Pan Barrita Semillada 115 G', '', 0.5, 0.5, 'KG');
  assert.equal(barrita.precioUnidad, 4.348);
  assert.equal(H('Leche Entera 1L', 'A', 1.24, 1.24, 'LT').aproximado, false);
});

test('tamaños escritos en el nombre', () => {
  assert.deepEqual(b.leerTamano('Batido 6 x 200ML'), { unidad: 'L', cantidad: 1.2 });
  assert.deepEqual(b.leerTamano('Refresco 2 x 1,25L'), { unidad: 'L', cantidad: 2.5 });
  assert.deepEqual(b.leerTamano('Cerveza 20Cl x 6UD'), { unidad: 'L', cantidad: 1.2 });
  assert.deepEqual(b.leerTamano('Detergente Líquido 83Lv'), { unidad: 'lavado', cantidad: 83 });
  assert.equal(b.leerTamano('Huevos Libres de Jaulas L 6UD').cantidad, 6);
  assert.equal(b.leerTamano('Aceite Virgen'), null);
});

test('huevos: por docena, sin pastas al huevo y conservando la talla', () => {
  const l = H('Huevos Libres de Jaulas L 6UD', 'NATURALSA', 1.9, 1.9);
  assert.equal(l.unidad, 'docena');
  assert.equal(l.precioUnidad, 3.8);
  assert.equal(l.nombre, 'Huevos Libres de Jaulas L');
  assert.deepEqual(b.tiposDe(l), ['Tamaño L']);
  const pasta = H('Pasta Spaguetti Huevo 450G', 'GALLO', 1.85, 4.11, 'KG');
  assert.deepEqual(b.clasificar([l, pasta], 'huevos').principales, [l]);
});

test('aceite de oliva no es atún en aceite de oliva', () => {
  const aceite = H('Aceite de Oliva Virgen Extra 3L', 'COOSUR', 13.95, 4.65, 'LT');
  const atun = H('Atún Claro en Aceite de Oliva 125G', 'ALTEZA', 1.36, 10.88, 'KG');
  assert.deepEqual(b.clasificar([aceite, atun], 'aceite de oliva').principales, [aceite]);
  assert.deepEqual(b.clasificar([aceite, atun], 'atun').principales, [atun]);
});

test('la marca y los cortes también cuentan como lo que se busca', () => {
  assert.equal(b.relevancia(H('Refresco Cola Zero Botella 2 x 1,25L', 'COCA COLA', 3.3, 1.32, 'LT'), 'coca cola'), 3);
  assert.equal(b.relevancia({ nombre: 'Pechugas de pollo', marca: '' }, 'pollo'), 3);
  assert.equal(b.relevancia({ nombre: 'Banana', marca: '' }, 'plátano'), 3);
  assert.equal(b.relevancia({ nombre: 'Yogurt Griego Natural', marca: 'DANONE' }, 'yogur griego'), 3);
  assert.equal(b.relevancia({ nombre: 'Lechuga iceberg', marca: '' }, 'leche'), 0);
});

test('corrige erratas y no toca lo que está bien', () => {
  assert.equal(b.corregir('lehce', leches), 'leche');
  assert.equal(b.corregir('leche', leches), null);
  assert.equal(b.corregir('lec', leches), null);
  assert.equal(b.corregir('ordenador', leches), null);
});

test('equivalente: mismo tipo y tamaño', () => {
  const semi = leches[7];
  const art = b.crearArticulo(semi, leches);
  assert.equal(art.H.nombre, 'Leche Semidesnatada');
  const desnatada = b.crearArticulo(leches[9], leches);
  assert.equal(desnatada.H, null);
  assert.ok(desnatada.alternativas.length > 0);
});

test('fruta a granel: se compara la misma cantidad', () => {
  const pieza = M('Plátano de Canarias IGP', 0.39, 2.45, 'kg', 0.16, 'kg', '');
  const granel = H('Plátano Canario Super €/KG', '', 2.45, 2.45, 'KG');
  const art = b.crearArticulo(pieza, [granel]);
  assert.ok(art.H);
  assert.equal(b.precioEn(art, 'H'), 0.39);
});

test('totales: lo que falta en una tienda se compra en la otra', () => {
  const semi = { ...b.crearArticulo(leches[7], leches), cantidad: 6 };
  const sola = b.crearArticulo(leches[9], leches);
  assert.deepEqual(b.totalPlan([semi, sola], 'M'), { total: 5.79, fuera: 0 });
  assert.deepEqual(b.totalPlan([semi, sola], 'H'), { total: 7.35, fuera: 1 });
  assert.equal(b.totalPlan([semi, sola], 'S').total, 5.79);
});

test('filtros por tipo', () => {
  const { principales } = b.clasificar(leches, 'leche');
  assert.deepEqual(b.filtrosPara(principales, 'leche').sort(), ['Entera', 'Semidesnatada']);
});

test('datos dudosos de Hiperber', () => {
  assert.equal(H('Queso Gouda Barra €/KG', '', 8.95, 2.98, 'KG').precioUnidad, 8.95);
  assert.equal(H('Cerveza Rubia Lata 330ML', 'X', 0.28, 0.85, 'LT').formato, '330 ml');
});

test('huevos de codorniz y pan rallado solo si se piden', () => {
  assert.equal(b.relevancia({ nombre: 'Huevos de codorniz', marca: '' }, 'huevos'), 1);
  assert.equal(b.relevancia({ nombre: 'Huevos de codorniz', marca: '' }, 'huevos de codorniz'), 3);
  assert.equal(b.relevancia({ nombre: 'Pan rallado Hacendado', marca: '' }, 'pan'), 1);
});

test('formato de Mercadona por unidades y lavados', () => {
  assert.equal(M('Papel higiénico', 2.45, 0.205, 'ud', 1, 'ud').formato, '12 uds.');
  assert.equal(M('Detergente', 3.6, 0.06, 'lv', 3, 'l').formato, '60 lavados');
});

test('el tamaño escrito en la búsqueda filtra los resultados', () => {
  const garrafa = H('Agua Mineral Natural Garrafa 5L', 'BEZOYA', 1.99, 0.4, 'LT');
  const botella = H('Agua Mineral Natural Botella 1,5L', 'BEZOYA', 0.69, 0.46, 'LT');
  for (const q of ['agua bezoya 5l', 'bezoya 5 litros', 'garrafa de agua bezoya de 5 litros', 'Bezoya 5 L']) {
    const { principales, menciones } = b.clasificar([botella, garrafa], q);
    assert.deepEqual(principales, [garrafa], q);
    assert.deepEqual(menciones, q.startsWith('garrafa') ? [] : [botella], q);
  }
  assert.deepEqual(b.separarTamano('leche entera'), { texto: 'leche entera', tamano: null });
  assert.equal(b.clasificar([botella], 'bezoya 5l').principales.length, 1);
});
