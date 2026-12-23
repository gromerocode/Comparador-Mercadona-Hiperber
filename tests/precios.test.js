import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/precios.js';

const tiendas = {
  'product/15462': { priceData: { prices: [{ id: 'PRICE', value: { centAmount: 2.29 } }, { id: 'OFFER_PRICE', value: { centAmount: 1.99 } }] } },
  'products/27314': { price_instructions: { unit_price: '4.62', previous_unit_price: null } }
};
globalThis.fetch = async (url) => {
  const clave = Object.keys(tiendas).find((k) => String(url).includes(k));
  return clave ? Response.json(tiendas[clave]) : new Response('', { status: 500 });
};
const pedir = async (ids, method = 'GET') => {
  let salida;
  const res = { setHeader() {}, status(c) { salida = [c]; return res; }, json(d) { salida.push(d); } };
  await handler({ method, url: `/api/precios?ids=${ids}` }, res);
  return salida;
};

test('precio actual en las dos tiendas, y null si una no responde', async () => {
  assert.deepEqual(await pedir('hiperber-15462,mercadona-27314,hiperber-1'), [200, {
    'hiperber-15462': { actual: 1.99, normal: 2.29, promocion: null },
    'mercadona-27314': { actual: 4.62, normal: null, promocion: null },
    'hiperber-1': null
  }]);
});

test('rechaza peticiones no válidas', async () => {
  assert.equal((await pedir('hiperber-..%2F..'))[0], 400);
  assert.equal((await pedir(''))[0], 400);
  assert.equal((await pedir('hiperber-1', 'POST'))[0], 405);
});

test('promociones de Hiperber por varias unidades', async () => {
  const { leerPromocion } = await import('../src/lib/promociones.js');
  const o = (shortDescription, mas = {}) => [{ shortDescription, from: '2026-12-01T00:00:00Z', to: '2027-01-15T00:00:00Z', ...mas }];
  const hoy = Date.parse('2026-12-23');
  assert.deepEqual(leerPromocion(o('Pague 9 unidades y llevese 12 Unidades'), hoy), { texto: 'Paga 9 y llévate 12', factor: 0.75 });
  assert.deepEqual(leerPromocion(o('Descuento de 50%  en la 2 Unidad '), hoy), { texto: '2.ª unidad con un 50 % menos', factor: 0.75 });
  assert.equal(leerPromocion(o('Descuento de 1%  en la 3 Unidad '), hoy), null);
  assert.equal(leerPromocion(o('Oferta Descuento'), hoy), null);
  assert.equal(leerPromocion(o('Pague 1 unidades y llevese 2 Unidades', { to: '2026-12-20T00:00:00Z' }), hoy), null);
  assert.equal(leerPromocion(o('Regalo de una taza'), hoy).texto, 'Regalo de una taza');
  assert.equal(leerPromocion(undefined), null);
});
