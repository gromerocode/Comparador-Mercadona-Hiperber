const SEARCH_URL = 'https://tienda.hiperber.com/api/rest/V1.0/catalog/searcher/products';

/**
 * Proxy del buscador de Hiperber. Su API ya no envía Access-Control-Allow-Origin,
 * así que el navegador no puede llamarla directamente.
 * Solo reenvía búsquedas (parámetro q), no cualquier ruta.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { searchParams } = new URL(req.url, 'http://localhost');
  const query = (searchParams.get('q') || '').trim();

  const limit = Math.min(Math.max(parseInt(searchParams.get('limit'), 10) || 20, 1), 60);

  // Llamada vacía al abrir la app: deja la función arrancada para la primera búsqueda
  if (!query) {
    res.status(204).end();
    return;
  }

  if (query.length > 100) {
    res.status(400).json({ error: 'Invalid query' });
    return;
  }

  try {
    const response = await fetch(`${SEARCH_URL}?q=${encodeURIComponent(query)}&limit=${limit}`, {
      headers: { 'Accept': 'application/json', 'User-Agent': 'AhorraSuper/1.0' },
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
      console.error('Hiperber respondió con estado', response.status);
      res.status(502).json({ error: 'Hiperber request failed', status: response.status });
      return;
    }

    const data = await response.json();
    // Caché breve en el CDN de Vercel para no repetir búsquedas iguales a Hiperber
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
    res.status(200).json(data);
  } catch (error) {
    console.error('Error en el proxy de Hiperber:', error);
    res.status(502).json({ error: 'Failed to proxy request' });
  }
}
