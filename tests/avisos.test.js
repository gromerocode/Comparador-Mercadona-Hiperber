import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import https from 'node:https';

process.env.KV_REST_API_URL = 'https://redis.prueba';
process.env.KV_REST_API_TOKEN = 'x';

/* Redis en memoria con las órdenes que usa la app */
const db = new Map();
const ordenes = {
  GET: (k) => db.get(k) ?? null,
  SET: (k, v, ...o) => { if (o.includes('NX') && db.has(k)) return null; db.set(k, v); return 'OK'; },
  DEL: (...ks) => ks.filter((k) => db.delete(k)).length,
  SADD: (k, v) => { db.set(k, (db.get(k) || new Set()).add(v)); return 1; },
  SREM: (k, v) => { db.get(k)?.delete(v); return 1; },
  SCARD: (k) => db.get(k)?.size || 0,
  SMEMBERS: (k) => [...(db.get(k) || [])],
  HSET: (k, ...p) => { const h = db.get(k) || {}; for (let i = 0; i < p.length; i += 2) h[p[i]] = p[i + 1]; db.set(k, h); return 1; },
  HDEL: (k, ...f) => { f.forEach((x) => delete db.get(k)?.[x]); return 1; },
  HGETALL: (k) => Object.entries(db.get(k) || {}).flat()
};
const tienda = {};
globalThis.fetch = async (url, o) => {
  if (String(url).startsWith('https://redis.prueba')) {
    const [c, ...a] = JSON.parse(o.body);
    return Response.json({ result: ordenes[c](...a) });
  }
  const id = String(url).match(/product\/(\d+)|products\/(\d+)/);
  const t = tienda[id[1] || id[2]];
  return t ? Response.json(t) : new Response('', { status: 500 });
};

/* El envío real se sustituye por un servicio que apunta las peticiones */
let envios = 0;
let estado = 201;
https.request = (opciones, alResponder) => {
  const eventos = {};
  return {
    on(n, f) { eventos[n] = f; return this; },
    write() {},
    setTimeout() {},
    destroy() {},
    end() {
      envios++;
      const r = { statusCode: estado, headers: {}, on(n, f) { if (n === 'end') setImmediate(f); return r; } };
      setImmediate(() => alResponder(r));
    }
  };
};

const { default: avisos } = await import('../api/avisos.js');
const { default: revisar } = await import('../api/revisar.js');
const { limpiarProducto, mensajeBajada, suscripcionValida } = await import('../api/_avisos.js');

const llamar = async (h, method, body) => {
  let codigo; let datos;
  const res = { setHeader() {}, status(c) { codigo = c; return res; }, json(d) { datos = d; } };
  await h({ method, body, headers: {} }, res);
  return [codigo, datos];
};
const ecdh = crypto.createECDH('prime256v1');
const suscripcion = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: ecdh.generateKeys('base64url'), auth: crypto.randomBytes(16).toString('base64url') } };
const garrafa = { id: 'hiperber-15462', nombre: 'Agua Mineral Natural Garrafa', marca: 'BEZOYA', formato: '5 L', precio: 1.99 };
const hiperber = (normal, oferta) => ({ priceData: { prices: [{ id: 'PRICE', value: { centAmount: normal } }, ...(oferta ? [{ id: 'OFFER_PRICE', value: { centAmount: oferta } }] : [])] } });
const otroDia = async () => { db.delete('avisos:revision'); return (await llamar(revisar, 'GET'))[1]; };

test('ciclo completo: ya en oferta, termina, vuelve la oferta', async () => {
  const [, info] = await llamar(avisos, 'GET');
  assert.equal(info.activo, true);
  assert.equal((await llamar(avisos, 'GET'))[1].clave, info.clave);

  tienda[15462] = hiperber(2.29, 1.99);
  assert.deepEqual(await llamar(avisos, 'POST', { suscripcion, productos: [garrafa] }), [200, { productos: 1 }]);
  assert.equal(envios, 1, 'confirmación al activar');

  assert.equal((await otroDia()).avisados, 0, 'la oferta actual no avisa');
  tienda[15462] = hiperber(2.29);
  assert.equal((await otroDia()).avisados, 0, 'al acabar la oferta no avisa');
  tienda[15462] = hiperber(2.29, 1.89);
  assert.equal((await otroDia()).avisados, 1, 'la siguiente oferta avisa');
  assert.equal((await otroDia()).avisados, 0, 'y solo una vez');
  assert.equal(envios, 2);
});

test('volver a enviar la lista no cambia el precio de referencia', async () => {
  tienda[15462] = hiperber(2.29);
  await otroDia();
  await llamar(avisos, 'POST', { suscripcion, productos: [garrafa] });
  tienda[15462] = hiperber(2.29, 2.09);
  assert.equal((await otroDia()).avisados, 1);
});

test('una segunda llamada el mismo día no hace nada', async () => {
  assert.equal((await llamar(revisar, 'GET'))[1].hecho, false);
});

test('si el envío falla se reintenta, y si el móvil ya no existe se borra', async () => {
  tienda[15462] = hiperber(2.29, 1.5);
  estado = 500;
  assert.equal((await otroDia()).avisados, 0);
  estado = 201;
  assert.equal((await otroDia()).avisados, 1);
  tienda[15462] = hiperber(2.29, 1.2);
  estado = 410;
  await otroDia();
  estado = 201;
  assert.equal(ordenes.SCARD('avisos:todos'), 0);
});

test('Mercadona, tienda caída y lista vacía', async () => {
  tienda[27314] = { price_instructions: { unit_price: '4.20' } };
  await llamar(avisos, 'POST', { suscripcion, productos: [{ id: 'mercadona-27314', nombre: 'Agua', precio: 4.62 }, { id: 'hiperber-1', nombre: 'Caído', precio: 1 }] });
  const r = await otroDia();
  assert.equal(r.avisados, 1);
  assert.equal(r.sinPrecio, 1);
  await llamar(avisos, 'POST', { suscripcion, productos: [] });
  assert.equal(ordenes.SCARD('avisos:todos'), 0);
});

test('rechaza datos no válidos', async () => {
  assert.equal(suscripcionValida({ ...suscripcion, endpoint: 'https://ejemplo.com/x' }), false);
  assert.equal(suscripcionValida({ ...suscripcion, endpoint: 'http://fcm.googleapis.com/x' }), false);
  assert.equal(limpiarProducto({ id: 'hiperber-../../x', precio: 1 }), null);
  assert.equal((await llamar(avisos, 'POST', {}))[0], 400);
});

test('texto de la notificación', () => {
  const m = mensajeBajada([{ ...garrafa, actual: 1.89, antes: 2.29 }]);
  assert.equal(m.titulo, 'Ha bajado de precio en Hiperber');
  assert.equal(m.texto, 'Agua Mineral Natural Garrafa, BEZOYA, 5 L: 1,89 €, antes 2,29 €');
});

test('precios actuales de los favoritos', async () => {
  const { default: precios } = await import('../api/precios.js');
  const pedir = async (ids) => {
    let salida;
    const res = { setHeader() {}, status(c) { salida = [c]; return res; }, json(d) { salida.push(d); } };
    await precios({ method: 'GET', url: `/api/precios?ids=${ids}` }, res);
    return salida;
  };
  tienda[15462] = hiperber(2.29, 1.99);
  assert.deepEqual(await pedir('hiperber-15462,hiperber-1'), [200, { 'hiperber-15462': { actual: 1.99, normal: 2.29 }, 'hiperber-1': null }]);
  assert.equal((await pedir('hiperber-..%2F..'))[0], 400);
  assert.equal((await pedir(''))[0], 400);
});
