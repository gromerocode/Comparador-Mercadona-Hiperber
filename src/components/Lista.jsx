import { useState } from 'react';
import { Check, ChevronRight, Minus, Plus } from 'lucide-react';
import { TIENDAS, euros, otraTienda, precioEn, tiendaDe, totalPlan } from '../lib/busqueda';
import Foto from './Foto';
import Hoja from './Hoja';
import { cerrarHoja } from './cerrarHoja';

const NOMBRES_PLAN = { S: 'Repartida entre los dos', M: 'Todo en Mercadona', H: 'Todo en Hiperber' };

export default function Lista({ lista, setLista }) {
  const [plan, setPlan] = useState('S');
  const [cambiando, setCambiando] = useState(null);
  const [vaciando, setVaciando] = useState(false);

  if (!lista.length) {
    return (
      <div className="lista">
        <h1>Tu lista</h1>
        <div className="vacio">
          <strong>Todavía está vacía</strong>
          <span>Busca un producto y pulsa + para añadirlo. Aquí verás en qué tienda te sale mejor.</span>
        </div>
      </div>
    );
  }

  const planes = { S: totalPlan(lista, 'S'), M: totalPlan(lista, 'M'), H: totalPlan(lista, 'H') };
  const mejor = planes.S.total;
  const peor = Math.max(planes.M.total, planes.H.total);
  const explicar = (id) => {
    if (id === 'S') return peor - mejor > 0.004 ? `Ahorras ${euros(peor - mejor)} frente a la más cara` : 'Mismo precio en las dos';
    const partes = [];
    if (planes[id].total - mejor > 0.004) partes.push(`${euros(planes[id].total - mejor)} más`);
    if (planes[id].fuera) partes.push(`${planes[id].fuera} solo en ${TIENDAS[otraTienda(id)]}`);
    return partes.join(', ') || 'Igual de barato';
  };
  const cambiar = (id, cambios) => setLista((l) => l.map((a) => (a.id === id ? { ...a, ...cambios } : a)).filter((a) => a.cantidad > 0));
  const articulo = lista.find((a) => a.id === cambiando);

  return (
    <div className="lista">
      <h1>Dónde comprar tu lista</h1>
      <div className="planes">
        {['S', 'M', 'H'].map((id) => (
          <button type="button" key={id} aria-pressed={plan === id} onClick={() => setPlan(id)}>
            <span><strong>{NOMBRES_PLAN[id]}</strong><span>{explicar(id)}</span></span>
            <span className="precio">{euros(planes[id].total)}</span>
          </button>
        ))}
      </div>
      {['M', 'H'].map((t) => {
        const suyos = lista.filter((a) => tiendaDe(a, plan) === t);
        if (!suyos.length) return null;
        const suma = suyos.reduce((n, a) => n + precioEn(a, t) * a.cantidad, 0);
        return (
          <section key={t} className="grupo">
            <h2 className={`tienda-${t}`}><span>{TIENDAS[t]}</span><span>{euros(suma)}</span></h2>
            <ul>
              {suyos.map((a) => {
                const p = a[t];
                const o = otraTienda(t);
                const alli = precioEn(a, o);
                return (
                  <li key={a.id} className={a.hecho ? 'hecho' : ''}>
                    <button type="button" className="casilla" aria-pressed={a.hecho} aria-label={`Ya lo tengo: ${p.nombre}`} onClick={() => cambiar(a.id, { hecho: !a.hecho })}>
                      <span>{a.hecho && <Check size={18} strokeWidth={3.5} aria-hidden="true" />}</span>
                    </button>
                    <div className="datos">
                      <span className="nombre">{p.nombre}</span>
                      {p.formato && <span className="detalle">{p.formato}</span>}
                      {a[o] || a.alternativas.length > 0 ? (
                        <button type="button" className="equivalente" onClick={() => setCambiando(a.id)}>
                          {alli === null ? `Elegir uno en ${TIENDAS[o]}` : `En ${TIENDAS[o]}, ${euros(alli * a.cantidad)}`}
                          <ChevronRight size={16} aria-hidden="true" />
                        </button>
                      ) : <span className="detalle">Sin equivalente en {TIENDAS[o]}</span>}
                    </div>
                    <div className="cantidad">
                      <strong>{euros(precioEn(a, t) * a.cantidad)}</strong>
                      <div>
                        <button type="button" aria-label={`${a.cantidad === 1 ? 'Quitar de la lista' : 'Quitar uno'}: ${p.nombre}`} onClick={() => cambiar(a.id, { cantidad: a.cantidad - 1 })}><Minus size={18} aria-hidden="true" /></button>
                        <span>{a.cantidad}</span>
                        <button type="button" aria-label={`Añadir uno: ${p.nombre}`} onClick={() => cambiar(a.id, { cantidad: a.cantidad + 1 })}><Plus size={18} aria-hidden="true" /></button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <button type="button" className="boton-secundario" onClick={() => setVaciando(true)}>Vaciar la lista</button>
      {articulo && <Equivalentes articulo={articulo} onElegir={(cambios) => cambiar(articulo.id, cambios)} onCerrar={() => setCambiando(null)} />}
      {vaciando && (
        <Hoja titulo="Vaciar la lista" onCerrar={() => setVaciando(false)}>
          <>
              <h2>¿Vaciar la lista?</h2>
              <p>Se quitarán {lista.length === 1 ? 'el producto que hay' : `los ${lista.length} productos`}.</p>
              <button type="button" className="boton-principal" onClick={(e) => { cerrarHoja(e); setLista([]); }}>Vaciar</button>
              <button type="button" className="boton-secundario" onClick={cerrarHoja}>Cancelar</button>
            </>
        </Hoja>
      )}
    </div>
  );
}

function Equivalentes({ articulo, onElegir, onCerrar }) {
  const base = articulo[articulo.base];
  const otra = otraTienda(articulo.base);
  return (
    <Hoja titulo={`Equivalente en ${TIENDAS[otra]}`} onCerrar={onCerrar}>
      <>
          <h2>¿Cuál comprarías en {TIENDAS[otra]}?</h2>
          <p>En vez de {base.nombre}{base.formato && `, ${base.formato}`}</p>
          <div className="alternativas">
            {[...articulo.alternativas, null].map((p) => (
              <button type="button" key={p?.id || 'ninguno'} aria-pressed={(articulo[otra]?.id || null) === (p?.id || null)} onClick={(e) => { onElegir({ [otra]: p }); cerrarHoja(e); }}>
                {p ? (
                  <>
                    <Foto src={p.imagen} />
                    <span className="datos"><span className="nombre">{p.nombre}</span><span className="detalle">{p.formato}</span></span>
                    <strong>{euros(precioEn({ ...articulo, [otra]: p }, otra))}</strong>
                  </>
                ) : <span className="nombre">Ninguno me sirve</span>}
              </button>
            ))}
          </div>
        </>
    </Hoja>
  );
}
