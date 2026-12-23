import { idValido, porTandas, precioActual } from './_tiendas.js';

/** GET ?ids=hiperber-15462,mercadona-27314 → { "hiperber-15462": { actual, normal }, ... }. null si la tienda no lo da. */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const { searchParams } = new URL(req.url, 'http://localhost');
  const ids = [...new Set((searchParams.get('ids') || '').split(','))].filter(Boolean);
  if (!ids.length || ids.length > 50 || !ids.every(idValido)) {
    res.status(400).json({ error: 'Productos no válidos' });
    return;
  }
  const precios = {};
  await porTandas(ids, 10, async (id) => { precios[id] = await precioActual(id); });
  const completo = Object.values(precios).every(Boolean);
  res.setHeader('Cache-Control', completo ? 'public, s-maxage=600' : 'no-store');
  res.status(200).json(precios);
}
