import { useCallback, useEffect, useRef } from 'react';

/** Panel que sube desde abajo. Usa <dialog>, que ya gestiona el foco y la tecla Escape. */
export default function Hoja({ titulo, onCerrar, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo.open) dialogo.showModal();
  }, []);
  const cerrar = useCallback(() => ref.current?.close(), []);
  return (
    <dialog ref={ref} className="hoja" aria-label={titulo} onClose={onCerrar} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <div className="hoja-dentro">{children}</div>
    </dialog>
  );
}
