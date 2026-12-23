import { Check, Plus, Star } from 'lucide-react';
import { TIENDAS, euros, eurosUnidad, normalizar } from '../lib/busqueda';
import Foto from './Foto';
import Promocion, { Sello } from './Promocion';

export default function Producto({ producto: p, enLista, onAlternar, favorito, onFavorito }) {
  const marca = p.marca && !normalizar(p.nombre).includes(normalizar(p.marca)) ? p.marca : '';
  return (
    <li className="producto">
      <Foto src={p.imagen} />
      <div className="datos">
        <span className={`tienda tienda-${p.tienda}`}>{TIENDAS[p.tienda]}<Sello tienda={p.tienda} rebajado={!!p.precioOriginal} promocion={p.promocion} /></span>
        <span className="nombre">{p.nombre}</span>
        <span className="detalle">{[marca && marca.toLowerCase(), p.formato].filter(Boolean).map((t, i) => <span key={i} className={i === 0 && marca ? 'fabricante' : ''}>{t}</span>)}</span>
      </div>
      <div className="importe">
        {p.precioOriginal && <s aria-label={`Antes ${euros(p.precioOriginal)}`}>{euros(p.precioOriginal)}</s>}
        <span className="precio">{euros(p.precio)}</span>
        {p.precioUnidad && <span className="detalle">{p.aproximado ? '≈ ' : ''}{eurosUnidad(p.precioUnidad)}/{p.unidad}</span>}
        <Promocion promocion={p.promocion} precio={p.precio} />
      </div>
      <div className="acciones">
      <button type="button" className={`anadir ${enLista ? 'puesto' : ''}`} aria-pressed={enLista} aria-label={`${enLista ? 'Quitar de la lista' : 'Añadir a la lista'}: ${p.nombre}, ${TIENDAS[p.tienda]}`} onClick={onAlternar}>
        {enLista ? <Check size={22} aria-hidden="true" /> : <Plus size={22} aria-hidden="true" />}
      </button>
      <button type="button" className={`estrella ${favorito ? 'puesta' : ''}`} aria-pressed={favorito} aria-label={`${favorito ? 'Quitar de la portada' : 'Guardar en la portada'}: ${p.nombre}, ${TIENDAS[p.tienda]}`} onClick={onFavorito}>
        <Star size={24} fill={favorito ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
      </div>
    </li>
  );
}
