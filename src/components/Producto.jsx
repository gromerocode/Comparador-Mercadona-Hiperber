import { Bell, BellRing, Check, Plus } from 'lucide-react';
import { TIENDAS, euros, eurosUnidad, normalizar } from '../lib/busqueda';
import Foto from './Foto';

export default function Producto({ producto: p, enLista, onAlternar, vigilado, ocupado, onAvisar }) {
  const marca = p.marca && !normalizar(p.nombre).includes(normalizar(p.marca)) ? p.marca : '';
  return (
    <li className="producto">
      <Foto src={p.imagen} />
      <div className="datos">
        <span className={`tienda tienda-${p.tienda}`}>{TIENDAS[p.tienda]}</span>
        <span className="nombre">{p.nombre}</span>
        <span className="detalle">{[marca && marca.toLowerCase(), p.formato].filter(Boolean).map((t, i) => <span key={i} className={i === 0 && marca ? 'fabricante' : ''}>{t}</span>)}</span>
      </div>
      <div className="importe">
        {p.precioOriginal && <s aria-label={`Antes ${euros(p.precioOriginal)}`}>{euros(p.precioOriginal)}</s>}
        <span className="precio">{euros(p.precio)}</span>
        {p.precioUnidad && <span className="detalle">{p.aproximado ? '≈ ' : ''}{eurosUnidad(p.precioUnidad)}/{p.unidad}</span>}
      </div>
      <div className="acciones">
      <button type="button" className={`anadir ${enLista ? 'puesto' : ''}`} aria-pressed={enLista} aria-label={`${enLista ? 'Quitar de la lista' : 'Añadir a la lista'}: ${p.nombre}, ${TIENDAS[p.tienda]}`} onClick={onAlternar}>
        {enLista ? <Check size={22} aria-hidden="true" /> : <Plus size={22} aria-hidden="true" />}
      </button>
      <button type="button" className={`campana ${vigilado ? 'puesta' : ''}`} aria-pressed={vigilado} aria-busy={ocupado} aria-label={`${vigilado ? 'Dejar de avisarme' : 'Avisarme si baja de precio'}: ${p.nombre}, ${TIENDAS[p.tienda]}`} onClick={onAvisar}>
        {vigilado ? <BellRing size={22} aria-hidden="true" /> : <Bell size={22} aria-hidden="true" />}
      </button>
      </div>
    </li>
  );
}
