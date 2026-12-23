import { useSyncExternalStore } from 'react';

// Chrome avisa una sola vez, a veces antes de que React arranque: se guarda aquí.
let aviso = null;
const oyentes = new Set();
const cambiar = (nuevo) => {
  aviso = nuevo;
  oyentes.forEach((f) => f());
};

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  cambiar(e);
});
window.addEventListener('appinstalled', () => cambiar(null));

const suscribir = (f) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

const yaInstalada = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esMovil = () => /Android|iPhone|iPad/i.test(navigator.userAgent);

/** `ofrecer`: si se muestra el botón. `instalar`: abre el diálogo de Chrome; devuelve false si no puede. */
export function useInstalar() {
  const evento = useSyncExternalStore(suscribir, () => aviso);
  return {
    ofrecer: !yaInstalada() && (evento !== null || esMovil()),
    instalar: () => {
      if (!evento) return false;
      evento.prompt();
      cambiar(null); // cada aviso solo sirve una vez
      return true;
    }
  };
}
