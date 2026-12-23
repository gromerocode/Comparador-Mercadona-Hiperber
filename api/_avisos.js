import { createHash } from 'node:crypto';
import * as webpush from 'web-push';

const URL_REDIS = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN_REDIS = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const WEB = 'https://ahorrasuper.vercel.app';

export const TODOS = 'avisos:todos';
export const MAX_MOVILES = 200;
export const MAX_PRODUCTOS = 50;

export const hayBase = () => Boolean(URL_REDIS && TOKEN_REDIS);
export const claveDe = (endpoint) => createHash('sha256').update(endpoint).digest('hex').slice(0, 32);

export async function redis(...orden) {
  const respuesta = await fetch(URL_REDIS, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN_REDIS}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(orden),
    signal: AbortSignal.timeout(5000)
  });
  const datos = await respuesta.json();
  if (!respuesta.ok || datos.error) throw new Error(`Base de datos: ${datos.error || respuesta.status}`);
  return datos.result;
}

/** Claves con las que se firman las notificaciones. Se crean solas la primera vez y se guardan en la base. */
export async function clavesPush() {
  let guardadas = await redis('GET', 'avisos:vapid');
  if (!guardadas) {
    await redis('SET', 'avisos:vapid', JSON.stringify(webpush.generateVAPIDKeys()), 'NX');
    guardadas = await redis('GET', 'avisos:vapid');
  }
  return JSON.parse(guardadas);
}

// Solo servicios de notificaciones de los navegadores, para que nadie use el servidor contra otras webs.
const SERVICIOS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

export function suscripcionValida(s) {
  try {
    const url = new URL(s.endpoint);
    return url.protocol === 'https:' && !url.port && SERVICIOS.test(url.hostname) && s.endpoint.length < 1000
      && typeof s.keys?.p256dh === 'string' && s.keys.p256dh.length < 200 && typeof s.keys?.auth === 'string' && s.keys.auth.length < 100;
  } catch {
    return false;
  }
}

export function limpiarProducto(p) {
  if (!/^(hiperber|mercadona)-[\w.]{1,20}$/.test(p?.id || '')) return null;
  const precio = Number(p.precio);
  if (!(precio > 0 && precio < 10000)) return null;
  const texto = (t) => String(t || '').slice(0, 120);
  return { id: p.id, nombre: texto(p.nombre), marca: texto(p.marca), formato: texto(p.formato), precio };
}

/** Devuelve false si ese móvil ya no acepta notificaciones. */
export async function enviar(suscripcion, mensaje, claves) {
  try {
    await webpush.sendNotification(suscripcion, JSON.stringify(mensaje), {
      vapidDetails: { subject: WEB, publicKey: claves.publicKey, privateKey: claves.privateKey },
      TTL: 24 * 3600,
      timeout: 8000
    });
    return true;
  } catch (error) {
    if (error.statusCode === 404 || error.statusCode === 410) return false;
    throw error;
  }
}

export async function borrarMovil(clave) {
  await redis('DEL', `avisos:movil:${clave}`, `avisos:precios:${clave}`);
  await redis('SREM', TODOS, clave);
}

/** Precio actual de un producto, o null si la tienda no lo da. */
export async function precioActual(id) {
  const [tienda, codigo] = id.split(/-(.*)/);
  const url = tienda === 'hiperber'
    ? `https://tienda.hiperber.com/api/rest/V1.0/catalog/product/${codigo}`
    : `https://tienda.mercadona.es/api/products/${codigo}/?lang=es&wh=alc1`;
  try {
    const respuesta = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'AhorraSuper/1.0' }, signal: AbortSignal.timeout(8000) });
    if (!respuesta.ok) return null;
    const datos = await respuesta.json();
    let actual;
    let normal = null;
    if (tienda === 'hiperber') {
      const precios = datos.priceData?.prices || [];
      const valor = (tipo) => parseFloat(precios.find((p) => p.id === tipo)?.value?.centAmount);
      normal = valor('PRICE') || null;
      actual = valor('OFFER_PRICE') || normal;
    } else {
      actual = parseFloat(datos.price_instructions?.unit_price);
      normal = parseFloat(datos.price_instructions?.previous_unit_price) || null;
    }
    return actual > 0 ? { actual, normal } : null;
  } catch {
    return null;
  }
}

const euros = (n) => `${n.toFixed(2).replace('.', ',')} €`;

/** Texto de la notificación para los productos que han bajado. */
export function mensajeBajada(bajadas) {
  const linea = (b) => `${[b.nombre, b.marca, b.formato].filter(Boolean).join(', ')}: ${euros(b.actual)}, antes ${euros(b.antes)}`;
  if (bajadas.length === 1) {
    const [b] = bajadas;
    const tienda = b.id.startsWith('hiperber') ? 'Hiperber' : 'Mercadona';
    return { titulo: `Ha bajado de precio en ${tienda}`, texto: linea(b), url: `/#/buscar?q=${encodeURIComponent(`${b.nombre} ${b.marca}`.trim())}` };
  }
  const resto = bajadas.length - 3;
  return { titulo: `${bajadas.length} productos han bajado de precio`, texto: bajadas.slice(0, 3).map(linea).join('\n') + (resto > 0 ? `\ny ${resto} más` : ''), url: '/#/' };
}
