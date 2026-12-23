import { useEffect, useState } from 'react';
import { useGuardado } from './hooks.js';

const MAXIMO = 50;

/** Favoritos: se quedan en la portada con su precio actual. Se guardan en este móvil. */
export function useFavoritos() {
  const [favoritos, setFavoritos] = useGuardado('ahorrasuper_avisos', () => []);
  const [estadoPrecios, setEstadoPrecios] = useState(favoritos.length ? 'cargando' : 'listo');
  const [mensaje, setMensaje] = useState(null);

  // Al abrir la app (o volver a ella) se piden los precios de ahora mismo
  const ids = favoritos.map((f) => f.id).join(',');
  useEffect(() => {
    if (!ids) return;
    let vigente = true;
    let ultima = 0;
    const actualizar = async () => {
      if (document.visibilityState === 'hidden' || Date.now() - ultima < 60000) return;
      ultima = Date.now();
      try {
        const respuesta = await fetch(`/api/precios?ids=${ids}`);
        if (!respuesta.ok) throw new Error(`El servidor respondió ${respuesta.status}`);
        const precios = await respuesta.json();
        if (!vigente) return;
        const fecha = Date.now();
        setFavoritos((actuales) => actuales.map((f) => (precios[f.id] ? { ...f, ahora: { ...precios[f.id], fecha } } : f)));
        setEstadoPrecios(Object.values(precios).every(Boolean) ? 'listo' : 'incompleto');
      } catch (error) {
        console.error(error);
        ultima = 0;
        if (vigente) setEstadoPrecios('fallo');
      }
    };
    actualizar();
    document.addEventListener('visibilitychange', actualizar);
    return () => {
      vigente = false;
      document.removeEventListener('visibilitychange', actualizar);
    };
  }, [ids, setFavoritos]);

  useEffect(() => {
    if (!mensaje) return;
    const espera = setTimeout(() => setMensaje(null), 4000);
    return () => clearTimeout(espera);
  }, [mensaje]);

  const alternar = (p) => {
    if (favoritos.some((f) => f.id === p.id)) {
      setFavoritos(favoritos.filter((f) => f.id !== p.id));
      setMensaje('Quitado de la portada.');
    } else if (favoritos.length >= MAXIMO) {
      setMensaje(`Puedes tener hasta ${MAXIMO} favoritos. Quita alguno antes.`);
    } else {
      setFavoritos([...favoritos, {
        id: p.id, tienda: p.tienda, nombre: p.nombre, marca: p.marca, formato: p.formato, imagen: p.imagen,
        precio: p.precio, ahora: { actual: p.precio, normal: p.precioOriginal, promocion: p.promocion || null, fecha: Date.now() }
      }]);
      setMensaje('Guardado en la portada.');
    }
  };

  return { favoritos, alternar, estadoPrecios, mensaje };
}
