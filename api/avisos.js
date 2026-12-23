import { MAX_MOVILES, MAX_PRODUCTOS, TODOS, borrarMovil, claveDe, clavesPush, enviar, hayBase, limpiarProducto, redis, suscripcionValida } from './_avisos.js';

/**
 * GET  → si los avisos están activos y la clave pública para suscribirse.
 * POST → { suscripcion, productos }: guarda la lista completa de productos que vigila ese móvil.
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!hayBase()) {
    res.status(req.method === 'GET' ? 200 : 503).json({ activo: false });
    return;
  }

  try {
    if (req.method === 'GET') {
      res.status(200).json({ activo: true, clave: (await clavesPush()).publicKey });
      return;
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    const { suscripcion, productos } = req.body || {};
    if (!suscripcionValida(suscripcion) || !Array.isArray(productos) || productos.length > MAX_PRODUCTOS) {
      res.status(400).json({ error: 'Datos no válidos' });
      return;
    }
    const clave = claveDe(suscripcion.endpoint);
    const lista = productos.map(limpiarProducto).filter(Boolean);
    if (!lista.length) {
      await borrarMovil(clave);
      res.status(200).json({ productos: 0 });
      return;
    }

    const guardado = await redis('GET', `avisos:movil:${clave}`);
    if (!guardado && await redis('SCARD', TODOS) >= MAX_MOVILES) {
      res.status(429).json({ error: 'No caben más móviles' });
      return;
    }

    // Los que ya se vigilaban conservan su último precio; los nuevos parten del que se ve en la app
    const antes = new Set(guardado ? JSON.parse(guardado).productos.map((p) => p.id) : []);
    const ahora = new Set(lista.map((p) => p.id));
    const quitados = [...antes].filter((id) => !ahora.has(id));
    const nuevos = lista.filter((p) => !antes.has(p.id)).flatMap((p) => [p.id, String(p.precio)]);
    if (quitados.length) await redis('HDEL', `avisos:precios:${clave}`, ...quitados);
    if (nuevos.length) await redis('HSET', `avisos:precios:${clave}`, ...nuevos);
    const { endpoint, keys } = suscripcion;
    await redis('SET', `avisos:movil:${clave}`, JSON.stringify({ suscripcion: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }, productos: lista }));
    await redis('SADD', TODOS, clave);

    if (!guardado) {
      await enviar(suscripcion, { titulo: 'Avisos activados', texto: 'Te escribiré aquí cuando baje algo de lo que vigilas.', url: '/#/' }, await clavesPush())
        .catch((error) => console.error('No se pudo enviar la confirmación:', error));
    }
    res.status(200).json({ productos: lista.length });
  } catch (error) {
    console.error('Error en los avisos:', error);
    res.status(500).json({ error: 'No se pudo guardar' });
  }
}
