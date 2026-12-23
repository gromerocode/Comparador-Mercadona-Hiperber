import { useEffect, useRef, useState } from 'react';
import { useGuardado } from './hooks.js';
import { euros } from './lib/busqueda.js';

const MAXIMO = 50;
const compatible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const aBytes = (base64) => Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function suscribirse() {
  const registro = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, no) => setTimeout(() => no(new Error('El service worker no responde')), 8000))
  ]);
  const respuesta = await fetch('/api/avisos');
  const { activo, clave } = await respuesta.json();
  if (!activo) throw new Error('sin-activar');
  const actual = await registro.pushManager.getSubscription();
  if (actual) return actual;
  return registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave) });
}

async function guardarEnServidor(productos) {
  const suscripcion = await suscribirse();
  const respuesta = await fetch('/api/avisos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ suscripcion, productos: productos.map(({ id, nombre, marca, formato, precio }) => ({ id, nombre, marca, formato, precio })) })
  });
  if (!respuesta.ok) throw new Error(`El servidor respondió ${respuesta.status}`);
}

const MOTIVOS = {
  'no-compatible': 'este navegador no admite avisos',
  bloqueado: 'las notificaciones están bloqueadas en los ajustes de Chrome',
  'sin-activar': 'los avisos no están activados en el servidor'
};

async function activarAvisos(productos) {
  if (!compatible()) throw new Error('no-compatible');
  if (await Notification.requestPermission() !== 'granted') throw new Error('bloqueado');
  await guardarEnServidor(productos);
}

/**
 * Favoritos: se quedan en la portada con su precio actual y avisan si bajan.
 * Se guardan siempre en el móvil, aunque los avisos no se puedan activar.
 */
export function useFavoritos() {
  const [favoritos, setFavoritos] = useGuardado('ahorrasuper_avisos', () => []);
  const [avisosActivos, setAvisosActivos] = useGuardado('ahorrasuper_avisos_activos', () => false);
  const [estadoPrecios, setEstadoPrecios] = useState(favoritos.length ? 'cargando' : 'listo');
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const alAbrir = useRef(favoritos);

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

  // Al abrir se reenvía la lista, por si Chrome ha renovado la suscripción
  useEffect(() => {
    if (alAbrir.current.length && compatible() && Notification.permission === 'granted') {
      guardarEnServidor(alAbrir.current).then(() => setAvisosActivos(true)).catch((error) => {
        console.error('No se pudieron renovar los avisos:', error);
      });
    }
  }, [setAvisosActivos]);

  useEffect(() => {
    if (!mensaje) return;
    const espera = setTimeout(() => setMensaje(null), 7000);
    return () => clearTimeout(espera);
  }, [mensaje]);

  const conAvisos = async (productos) => {
    setOcupado(true);
    try {
      await activarAvisos(productos);
      setAvisosActivos(true);
      return null;
    } catch (error) {
      console.error(error);
      setAvisosActivos(false);
      return MOTIVOS[error.message] || 'no he podido conectar con el servidor';
    } finally {
      setOcupado(false);
    }
  };

  const alternar = async (p) => {
    if (ocupado) return;
    if (favoritos.some((f) => f.id === p.id)) {
      const quedan = favoritos.filter((f) => f.id !== p.id);
      setFavoritos(quedan);
      setMensaje('Quitado de la portada.');
      if (avisosActivos) guardarEnServidor(quedan).catch((error) => console.error('No se pudo quitar el aviso:', error));
      return;
    }
    if (favoritos.length >= MAXIMO) {
      setMensaje(`Puedes tener hasta ${MAXIMO} favoritos. Quita alguno antes.`);
      return;
    }
    const nuevos = [...favoritos, {
      id: p.id, tienda: p.tienda, nombre: p.nombre, marca: p.marca, formato: p.formato, imagen: p.imagen,
      precio: p.precio, ahora: { actual: p.precio, normal: p.precioOriginal, fecha: Date.now() }
    }];
    setFavoritos(nuevos);
    const problema = await conAvisos(nuevos);
    setMensaje(problema
      ? `Guardado en la portada, pero sin avisos: ${problema}.`
      : `Guardado en la portada. Te avisaré si baja de ${euros(p.precio)}.`);
  };

  const activar = async () => {
    if (ocupado) return;
    const problema = await conAvisos(favoritos);
    setMensaje(problema ? `No se han activado: ${problema}.` : 'Avisos activados. Te escribiré cuando baje un favorito.');
  };

  return { favoritos, alternar, activar, avisosActivos, estadoPrecios, ocupado, mensaje };
}
