import { textoTamano } from '../lib/busqueda.js';
import { conCache } from './cache.js';

const IS_DEV = import.meta.env?.DEV;
const BASE_URL = IS_DEV ? '/mercadona-api' : '/api/mercadona';
const CODIGO_POSTAL = '03203'; // Elche
const ALMACEN_ELCHE = 'alc1'; // el que Mercadona asigna hoy a ese código postal

const UNIDADES = { kg: ['kg', 1], l: ['L', 1], '100 g': ['kg', 10], '100 ml': ['L', 10], dc: ['docena', 1], dz: ['docena', 1], ud: ['ud', 1], lv: ['lavado', 1] };

export function normalizarMercadona(item) {
  const p = item.price_instructions || {};
  const precio = parseFloat(p.unit_price) || 0;
  const [unidad, factor] = UNIDADES[(p.reference_format || '').toLowerCase()] || [null, 1];
  const precioUnidad = unidad ? parseFloat(p.reference_price) * factor || null : null;
  const original = parseFloat(p.previous_unit_price);
  const medida = p.size_format === 'l' ? 'L' : p.size_format === 'kg' ? 'kg' : 'ud';
  const tamano = precioUnidad ? Math.round((precio / precioUnidad) * 1000) / 1000 : null;
  const seCuenta = tamano && ['ud', 'docena', 'lavado'].includes(unidad);
  const contenido = seCuenta ? textoTamano(unidad === 'docena' ? tamano : Math.round(tamano), unidad) : p.total_units > 1 && medida !== 'ud'
    ? `${p.total_units} x ${textoTamano(p.unit_size / p.total_units, medida)}`
    : textoTamano(p.unit_size, medida);

  return {
    id: `mercadona-${item.id}`,
    tienda: 'M',
    nombre: item.display_name || item.name || 'Producto',
    marca: item.brand || '',
    precio,
    precioOriginal: original > precio ? original : null,
    unidad,
    precioUnidad,
    tamano,
    aproximado: false,
    granel: false,
    formato: [item.packaging, contenido].filter(Boolean).join(', '),
    imagen: item.thumbnail || null
  };
}

const CLAVE_ALMACEN = 'ahorrasuper_almacen';

function almacenActual() {
  try {
    return localStorage.getItem(CLAVE_ALMACEN) || ALMACEN_ELCHE;
  } catch {
    return ALMACEN_ELCHE;
  }
}

/** Confirma con Mercadona el almacén de Elche, sin hacer esperar a las búsquedas. */
export async function confirmarAlmacen() {
  try {
    // En Vercel la ruta va sin barra final (con ella da 404); la función la añade.
    // En desarrollo se llama a Mercadona a través de Vite y sí hace falta.
    const respuesta = await fetch(`${BASE_URL}/postal-codes/actions/change-pc${IS_DEV ? '/' : ''}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ new_postal_code: CODIGO_POSTAL })
    });
    if (!respuesta.ok) throw new Error(`Mercadona respondió ${respuesta.status}`);
    const texto = await respuesta.text();
    const wh = (texto ? JSON.parse(texto) : {}).warehouse || respuesta.headers.get('x-customer-wh');
    if (wh) localStorage.setItem(CLAVE_ALMACEN, wh);
  } catch (error) {
    console.error('No se pudo confirmar el almacén de Mercadona:', error);
  }
}

/** Busca en el índice público de Mercadona. Lanza un error si la tienda no responde. */
export async function buscarMercadona(consulta) {
  const wh = almacenActual();
  return conCache(`mercadona_v5_${wh}_${consulta}`, async () => {
    const respuesta = await fetch(`https://7UZJKL1DJ0-dsn.algolia.net/1/indexes/products_prod_${wh}_es/query`, {
      method: 'POST',
      headers: {
        'x-algolia-application-id': '7UZJKL1DJ0',
        'x-algolia-api-key': '9d8f2e39e90df472b4f2e559a116fe17',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ params: `query=${encodeURIComponent(consulta)}&clickAnalytics=true&hitsPerPage=60` })
    });
    if (!respuesta.ok) throw new Error(`Mercadona respondió ${respuesta.status}`);
    const datos = await respuesta.json();
    return (datos.hits || []).map(normalizarMercadona).filter((p) => p.precio > 0);
  });
}
