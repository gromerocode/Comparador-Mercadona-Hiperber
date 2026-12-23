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

async function buscarEnLasDos(escrita) {
  const consulta = normalizar(escrita).trim().replace(/\s+/g, ' ');
  // A las tiendas se les pide sin el tamaño, que se filtra después: Mercadona no lo entiende
  const { texto } = separarTamano(consulta);
  const [m, h] = await Promise.allSettled([buscarMercadona(texto), buscarHiperber(texto)]);
  const errores = { M: m.status === 'rejected', H: h.status === 'rejected' };
  if (errores.M) console.error(m.reason);
  if (errores.H) console.error(h.reason);
  const deMercadona = m.value || [];
  let deHiperber = h.value || [];

  const correccion = corregir(texto, deMercadona);
  if (correccion && !errores.H) {
    try {
      deHiperber = await buscarHiperber(correccion);
    } catch (error) {
      console.error(error);
      errores.H = true;
    }
  }
  return { consulta: correccion ? consulta.replace(texto, correccion) : consulta, correccion, productos: [...deMercadona, ...deHiperber], errores };
}

/** Resultados de las dos tiendas. Descarta las respuestas de búsquedas anteriores. */
export function useBusqueda(consulta) {
  const [estado, setEstado] = useState({ clave: null, datos: null });
  const [intento, setIntento] = useState(0);
  const clave = `${consulta}#${intento}`;

  useEffect(() => {
    if (!consulta.trim()) return;
    let vigente = true;
    buscarEnLasDos(consulta).then((datos) => {
      if (vigente) setEstado({ clave, datos });
    });
    return () => { vigente = false; };
  }, [consulta, clave]);

  const reintentar = useCallback(() => setIntento((n) => n + 1), []);
  return { datos: estado.clave === clave ? estado.datos : null, reintentar };
}
