import { Star } from 'lucide-react';
import { ir } from '../hooks';
import { TIENDAS, euros, normalizar } from '../lib/busqueda';
import Foto from './Foto';

const dia = (fecha) => new Date(fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

/** Diferencia con el precio que tenía el día que se guardó. */
function cambio(f, actual) {
  const dif = actual - f.precio;
  if (Math.abs(dif) < 0.005) return null;
  return `${euros(Math.abs(dif))} ${dif < 0 ? 'menos' : 'más'} que al guardarlo`;
}

export default function Favoritos({ favoritos, alternar, activar, avisosActivos, estadoPrecios, ocupado }) {
  return (
    <section className="favoritos">
      <h2>Tus favoritos</h2>
      <ul>
        {favoritos.map((f) => {
          const { actual, normal, fecha } = f.ahora || { actual: f.precio };
          const oferta = normal > actual;
          const diferencia = cambio(f, actual);
          return (
            <li key={f.id}>
              <Foto src={f.imagen} />
              <button type="button" className="ver-producto datos" onClick={() => ir('buscar', `${f.nombre} ${f.marca || ''}`.trim())}>
                <span className={`tienda tienda-${f.tienda}`}>{TIENDAS[f.tienda]}</span>
                <span className="nombre">{f.nombre}</span>
                <span className="detalle">{f.marca && !normalizar(f.nombre).includes(normalizar(f.marca)) && <span className="fabricante">{f.marca.toLowerCase()}{f.formato && ', '}</span>}{f.formato}</span>
                {diferencia && <span className="detalle">{diferencia}</span>}
              </button>
              <span className={`precio-ahora ${estadoPrecios === 'cargando' ? 'cargando-precio' : ''}`}>
                {oferta && <span className="oferta">Oferta</span>}
                <span className="precio">{euros(actual)}</span>
                {oferta && <s aria-label={`Antes ${euros(normal)}`}>{euros(normal)}</s>}
                {estadoPrecios !== 'listo' && estadoPrecios !== 'cargando' && fecha && <span>del {dia(fecha)}</span>}
              </span>
              <button type="button" className="estrella puesta" aria-label={`Quitar de la portada: ${f.nombre}`} onClick={() => alternar(f)}>
                <Star size={24} fill="currentColor" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {estadoPrecios === 'fallo' && <p className="nota">No he podido actualizar los precios. Se muestran los últimos que vi.</p>}
      {!avisosActivos && <button type="button" className="boton-secundario" aria-busy={ocupado} onClick={activar}>Avisarme cuando baje alguno</button>}
    </section>
  );
}
