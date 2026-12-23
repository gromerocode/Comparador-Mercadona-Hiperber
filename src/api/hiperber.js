import { limpiarNombre, precioUnidadHiperber, textoTamano } from '../lib/busqueda.js';
import { leerPromocion } from '../lib/promociones.js';
import { conCache } from './cache.js';

export function normalizarHiperber(item) {
  const datos = item.productData || {};
  const precios = item.priceData?.prices || [];
  const oferta = precios.find((p) => p.id === 'OFFER_PRICE');
  const normal = precios.find((p) => p.id === 'PRICE') || precios[0];
  const actual = (oferta || normal)?.value || {};
  const precio = parseFloat(actual.centAmount) || 0;
  const original = oferta ? parseFloat(normal?.value?.centAmount) : null;
  const medida = precioUnidadHiperber(datos.name, precio, parseFloat(actual.centUnitAmount), item.priceData?.unitPriceUnitType);

  return {
    id: `hiperber-${item.id}`,
    tienda: 'H',
    nombre: limpiarNombre(datos.name),
    marca: datos.brand?.name || '',
    precio,
    precioOriginal: original > precio ? original : null,
    promocion: leerPromocion(item.offers),
    ...medida,
    formato: medida.granel ? 'A granel, 1 kg' : textoTamano(medida.tamano, medida.unidad),
    imagen: item.media?.[0]?.url || datos.imageURL || null
  };
}

/** Arranca la función de Vercel para que la primera búsqueda no espere. */
export function prepararHiperber() {
  if (import.meta.env?.PROD) fetch('/api/hiperber').catch(() => {});
}

/** Busca en Hiperber. Lanza un error si la tienda no responde. */
export function buscarHiperber(consulta) {
  return conCache(`hiperber_v6_${consulta}`, async () => {
    // La API de Hiperber no permite llamadas desde otros dominios (CORS), por lo que
    // pasamos por /api/hiperber: función de Vercel en producción y proxy de Vite en desarrollo.
    const respuesta = await fetch(`/api/hiperber?q=${encodeURIComponent(consulta)}&limit=60`);
    if (!respuesta.ok) throw new Error(`Hiperber respondió ${respuesta.status}`);
    const datos = await respuesta.json();
    return (datos.catalog?.products || [])
      .filter((item) => item.productData?.name)
      .map(normalizarHiperber)
      .filter((p) => p.precio > 0);
  });
}
