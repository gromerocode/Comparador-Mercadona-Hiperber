import { leerPromocion } from '../src/lib/promociones.js';

export const idValido = (id) => /^(hiperber|mercadona)-[\w.]{1,20}$/.test(id || '');

export async function porTandas(elementos, tamano, tarea) {
  for (let i = 0; i < elementos.length; i += tamano) await Promise.all(elementos.slice(i, i + tamano).map(tarea));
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
    let promocion = null;
    if (tienda === 'hiperber') {
      const precios = datos.priceData?.prices || [];
      const valor = (tipo) => parseFloat(precios.find((p) => p.id === tipo)?.value?.centAmount);
      normal = valor('PRICE') || null;
      actual = valor('OFFER_PRICE') || normal;
      promocion = leerPromocion(datos.offers);
    } else {
      actual = parseFloat(datos.price_instructions?.unit_price);
      normal = parseFloat(datos.price_instructions?.previous_unit_price) || null;
    }
    return actual > 0 ? { actual, normal, promocion } : null;
  } catch {
    return null;
  }
}
