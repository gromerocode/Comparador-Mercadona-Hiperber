import { useCallback, useEffect, useRef, useState } from 'react';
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

/** Productos vigilados. Se guardan en el móvil y en el servidor, que es quien revisa los precios. */
export function useAvisos() {
  const [vigilados, setVigilados] = useGuardado('ahorrasuper_avisos', () => []);
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(null);
  const alAbrir = useRef(vigilados);

  // Al abrir la app se vuelve a enviar la lista, por si Chrome ha renovado la suscripción
  useEffect(() => {
    if (alAbrir.current.length && compatible() && Notification.permission === 'granted') {
      guardarEnServidor(alAbrir.current).catch((error) => console.error('No se pudieron renovar los avisos:', error));
    }
  }, []);

  useEffect(() => {
    if (!mensaje) return;
    const espera = setTimeout(() => setMensaje(null), 7000);
    return () => clearTimeout(espera);
  }, [mensaje]);

  const alternar = useCallback(async (p) => {
    if (ocupado) return;
    const quitar = vigilados.some((v) => v.id === p.id);
    if (!quitar) {
      if (!compatible()) return setMensaje('Este navegador no admite avisos. Prueba con Chrome.');
      if (vigilados.length >= MAXIMO) return setMensaje(`Puedes vigilar hasta ${MAXIMO} productos. Quita alguno antes.`);
    }
    setOcupado(p.id);
    try {
      if (!quitar && await Notification.requestPermission() !== 'granted') {
        setMensaje('Las notificaciones están bloqueadas. Actívalas en los ajustes de Chrome para esta web.');
        return;
      }
      const nuevos = quitar
        ? vigilados.filter((v) => v.id !== p.id)
        : [...vigilados, { id: p.id, tienda: p.tienda, nombre: p.nombre, marca: p.marca, formato: p.formato, precio: p.precio, imagen: p.imagen }];
      await guardarEnServidor(nuevos);
      setVigilados(nuevos);
      if (quitar) setMensaje('Ya no te avisaré de este producto.');
      else setMensaje(`Te avisaré si baja de ${euros(p.precio)}.${p.precioOriginal ? ` Ya está en oferta: antes costaba ${euros(p.precioOriginal)}.` : ''}`);
    } catch (error) {
      console.error(error);
      setMensaje(error.message === 'sin-activar' ? 'Los avisos todavía no están activados en el servidor.' : 'No se ha podido guardar el aviso. Inténtalo otra vez.');
    } finally {
      setOcupado(null);
    }
  }, [ocupado, setVigilados, vigilados]);

  return { vigilados, alternar, ocupado, mensaje };
}
