import { euros } from '../lib/busqueda';

export default function Promocion({ promocion, precio }) {
  if (!promocion) return null;
  return (
    <span className="promocion">
      <strong>{promocion.texto}.</strong>
      {promocion.factor && <> Sale a {euros(precio * promocion.factor)} cada una.</>}
    </span>
  );
}

/** Mercadona no hace ofertas: baja el precio. Hiperber sí las publica como ofertas. */
export function Sello({ tienda, rebajado, promocion }) {
  if (!rebajado && !promocion) return null;
  return <> <span className="sello">{tienda === 'M' ? 'Ha bajado' : 'Oferta'}</span></>;
}
