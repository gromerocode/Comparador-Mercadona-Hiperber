import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { buscarMercadona } from './api/mercadona.js';
import { buscarHiperber } from './api/hiperber.js';
import { corregir, normalizar, separarTamano } from './lib/busqueda.js';

/* Navegación con el # de la dirección, para que funcione el botón Atrás del móvil. */
const suscribir = (f) => {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
};

export function useRuta() {
  const hash = useSyncExternalStore(suscribir, () => window.location.hash);
  const [vista, parametros] = hash.replace(/^#\/?/, '').split('?');
  const consulta = new URLSearchParams(parametros).get('q') || '';
  return { vista: vista === 'lista' ? 'lista' : vista === 'buscar' && consulta ? 'buscar' : 'inicio', consulta };
}

export function ir(vista, consulta, { reemplazar = false } = {}) {
  const hash = vista === 'inicio' ? '#/' : `#/${vista}${consulta ? `?q=${encodeURIComponent(consulta)}` : ''}`;
  if (hash === window.location.hash) return;
  if (reemplazar) window.location.replace(hash);
  else window.location.hash = hash;
}

export function useGuardado(clave, inicial) {
  const [valor, setValor] = useState(() => {
    try {
      const guardado = localStorage.getItem(clave);
      return guardado === null ? inicial() : JSON.parse(guardado);
    } catch {
      return inicial();
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch { /* almacenamiento lleno o bloqueado */ }
  }, [clave, valor]);
  return [valor, setValor];
}

const ESPERA_A_LA_OTRA = 350; // ms

/**
 * Busca en las dos tiendas. Si una tarda bastante más, llama antes a `alAvanzar` con lo que
 * ya haya. Si llegan casi a la vez se muestran juntas, para que la lista no salte.
 */
async function buscarEnLasDos(escrita, alAvanzar) {
  const consulta = normalizar(escrita).trim().replace(/\s+/g, ' ');
  // A las tiendas se les pide sin el tamaño, que se filtra después: Mercadona no lo entiende
  const { texto } = separarTamano(consulta);
  const listas = { M: [], H: [] };
  const errores = { M: false, H: false };
  const pendientes = { M: true, H: true };
  let correccion = null;
  let aviso = null;

  const resumen = () => ({
    consulta: correccion ? consulta.replace(texto, correccion) : consulta,
    correccion,
    productos: [...listas.M, ...listas.H],
    errores: { ...errores },
    pendientes: { ...pendientes }
  });
  const pedir = async (tienda, promesa) => {
    try {
      listas[tienda] = await promesa;
    } catch (error) {
      console.error(error);
      listas[tienda] = [];
      errores[tienda] = true;
    }
  };
  const terminar = (tienda) => {
    pendientes[tienda] = false;
    aviso ??= setTimeout(() => alAvanzar(resumen()), ESPERA_A_LA_OTRA);
  };

  const hiperber = pedir('H', buscarHiperber(texto));
  const mercadona = pedir('M', buscarMercadona(texto)).then(() => {
    correccion = corregir(texto, listas.M);
    terminar('M');
  });
  const hiperberCorregido = Promise.all([hiperber, mercadona]).then(async () => {
    if (correccion && !errores.H) await pedir('H', buscarHiperber(correccion));
  });
  hiperber.then(() => { if (pendientes.M) terminar('H'); });

  await hiperberCorregido;
  pendientes.H = false;
  clearTimeout(aviso);
  return resumen();
}

/** Resultados de las dos tiendas. Descarta las respuestas de búsquedas anteriores. */
export function useBusqueda(consulta) {
  const [estado, setEstado] = useState({ clave: null, datos: null });
  const [intento, setIntento] = useState(0);
  const clave = `${consulta}#${intento}`;

  useEffect(() => {
    if (!consulta.trim()) return;
    let vigente = true;
    const mostrar = (datos) => { if (vigente) setEstado({ clave, datos }); };
    buscarEnLasDos(consulta, mostrar).then(mostrar);
    return () => { vigente = false; };
  }, [consulta, clave]);

  const reintentar = useCallback(() => setIntento((n) => n + 1), []);
  return { datos: estado.clave === clave ? estado.datos : null, reintentar };
}
