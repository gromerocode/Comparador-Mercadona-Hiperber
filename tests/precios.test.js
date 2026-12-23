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
    'hiperber-15462': { actual: 1.99, normal: 2.29 },
    'mercadona-27314': { actual: 4.62, normal: null },
    'hiperber-1': null
  }]);
});

test('rechaza peticiones no válidas', async () => {
  assert.equal((await pedir('hiperber-..%2F..'))[0], 400);
  assert.equal((await pedir(''))[0], 400);
  assert.equal((await pedir('hiperber-1', 'POST'))[0], 405);
});
