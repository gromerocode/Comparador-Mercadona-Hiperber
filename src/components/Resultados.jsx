import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { ir, useBusqueda } from '../hooks';
import { NOMBRE_UNIDAD, TIENDAS, clasificar, euros, eurosUnidad, filtrosPara, ordenar, tiposDe, unidadPrincipal } from '../lib/busqueda';
import Hoja from './Hoja';
import { cerrarHoja } from './cerrarHoja';
import Producto from './Producto';

const POR_PAGINA = 20;

export default function Resultados({ consulta, lista, onAlternar, favoritos }) {
  const [texto, setTexto] = useState(consulta);
  const [previa, setPrevia] = useState(consulta);
  const [orden, setOrden] = useState('unidad');
  const [tienda, setTienda] = useState('T');
  const [hoja, setHoja] = useState(false);
  const { datos, reintentar } = useBusqueda(consulta);

  // La dirección puede cambiar desde fuera (botón Atrás)
  if (consulta !== previa) {
    setPrevia(consulta);
    if (texto.trim() !== consulta) setTexto(consulta);
  }

  // Busca sola al dejar de escribir
  useEffect(() => {
    const limpio = texto.trim();
    if (!limpio || limpio === consulta) return;
    const espera = setTimeout(() => ir('buscar', limpio, { reemplazar: true }), 300);
    return () => clearTimeout(espera);
  }, [texto, consulta]);

  const enviar = (e) => {
    e.preventDefault();
    if (texto.trim()) ir('buscar', texto.trim(), { reemplazar: true });
    e.currentTarget.querySelector('input').blur(); // esconde el teclado
  };

  return (
    <div className="resultados">
      <form className="buscador" role="search" onSubmit={enviar}>
        <button type="button" className="volver" onClick={() => ir('inicio')} aria-label="Volver al inicio"><ArrowLeft size={24} aria-hidden="true" /></button>
        <input type="search" enterKeyHint="search" autoComplete="off" aria-label="Buscar producto" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button type="button" className={`ajustes ${tienda !== 'T' || orden !== 'unidad' ? 'con-cambios' : ''}`} onClick={() => setHoja(true)} aria-label="Ordenar y elegir tienda"><SlidersHorizontal size={22} aria-hidden="true" /></button>
      </form>
      {datos
        ? <Encontrados key={datos.consulta} datos={datos} orden={orden} tienda={tienda} lista={lista} onAlternar={onAlternar} favoritos={favoritos} reintentar={reintentar} />
        : <Cargando />}
      {hoja && (
        <Hoja titulo="Ordenar y elegir tienda" onCerrar={() => setHoja(false)}>
          <>
              <h2>Ordenar</h2>
              <Opciones valor={orden} onCambio={setOrden} opciones={[['unidad', 'Más barato por kilo, litro o unidad'], ['envase', 'Más barato por envase']]} />
              <h2>Tienda</h2>
              <Opciones enFila valor={tienda} onCambio={setTienda} opciones={[['T', 'Las dos'], ['M', 'Mercadona'], ['H', 'Hiperber']]} />
              <button type="button" className="boton-principal" onClick={cerrarHoja}>Ver resultados</button>
            </>
        </Hoja>
      )}
    </div>
  );
}

function Opciones({ valor, onCambio, opciones, enFila }) {
  return (
    <div className={`opciones ${enFila ? 'en-fila' : ''}`}>
      {opciones.map(([id, nombre]) => <button type="button" key={id} aria-pressed={valor === id} onClick={() => onCambio(id)}>{nombre}</button>)}
    </div>
  );
}

function Cargando() {
  return (
    <div className="cargando" role="status">
      <span className="oculto">Buscando en las dos tiendas</span>
      <div className="hueco hueco-etiqueta" />
      {[1, 2, 3, 4].map((i) => <div key={i} className="hueco" />)}
    </div>
  );
}

function Encontrados({ datos, orden, tienda, lista, onAlternar, favoritos, reintentar }) {
  const [tipo, setTipo] = useState(null);
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [verMenciones, setVerMenciones] = useState(false);
  const { consulta, correccion, productos, errores, pendientes } = datos;

  const { principales, menciones } = useMemo(() => clasificar(productos, consulta), [productos, consulta]);
  const filtros = useMemo(() => filtrosPara(principales, consulta), [principales, consulta]);
  const delTipo = tipo ? principales.filter((p) => tiposDe(p).includes(tipo)) : principales;
  const unidad = unidadPrincipal(delTipo);
  const enTienda = (p) => tienda === 'T' || p.tienda === tienda;
  const mostrados = ordenar(delTipo.filter(enTienda), orden, unidad);
  const otros = ordenar(menciones.filter(enTienda), orden, unidad);

  const enLista = new Set(lista.flatMap((a) => [a.M?.id, a.H?.id]));
  const guardados = new Set(favoritos.favoritos.map((f) => f.id));
  const fila = (p) => <Producto key={p.id} producto={p} favorito={guardados.has(p.id)} onFavorito={() => favoritos.alternar(p)} enLista={enLista.has(p.id)} onAlternar={() => onAlternar(p, productos)} />;
  const caida = ['M', 'H'].filter((t) => errores[t]).map((t) => TIENDAS[t]);

  return (
    <>
      {filtros.length > 0 && (
        <div className="filtros" role="group" aria-label="Filtrar por tipo">
          {[null, ...filtros].map((t) => <button type="button" key={t || 'todo'} aria-pressed={tipo === t} onClick={() => { setTipo(t); setVisibles(POR_PAGINA); }}>{t || 'Todo'}</button>)}
        </div>
      )}
      {correccion && <p className="aviso">Mostrando resultados de <strong>«{correccion}»</strong></p>}
      {caida.length > 0 && (
        <div className="aviso aviso-error" role="alert">
          <span>{caida.join(' y ')} no {caida.length > 1 ? 'responden' : 'responde'} ahora mismo.</span>
          <button type="button" onClick={reintentar}>Reintentar</button>
        </div>
      )}
      {delTipo.length > 0 && <Etiqueta productos={delTipo} unidad={unidad} concreto={!!tipo} errores={errores} pendientes={pendientes} />}
      {mostrados.length > 0 ? (
        <>
          <div className="recuento">
            <span>{mostrados.length} {mostrados.length === 1 ? 'producto' : 'productos'}</span>
            <span>{orden === 'envase' || !unidad ? 'Por precio del envase' : `Por precio por ${NOMBRE_UNIDAD[unidad]}`}</span>
          </div>
          {(pendientes.M || pendientes.H) && <p className="aviso" role="status">Falta la respuesta de {TIENDAS[pendientes.M ? 'M' : 'H']}…</p>}
          <ul className="productos">{mostrados.slice(0, visibles).map(fila)}</ul>
          {visibles < mostrados.length && <button type="button" className="boton-secundario" onClick={() => setVisibles(visibles + POR_PAGINA)}>Ver más ({mostrados.length - visibles})</button>}
        </>
      ) : (
        caida.length < 2 && !pendientes.M && !pendientes.H && (
          <div className="vacio">
            <strong>{productos.length ? 'No hay productos con estos filtros' : `No he encontrado «${consulta}»`}</strong>
            <span>{productos.length ? 'Elige otro tipo o las dos tiendas.' : 'Prueba con una palabra más general, como «queso» en vez de la marca.'}</span>
          </div>
        )
      )}
      {!tipo && otros.length > 0 && (
        <>
          <button type="button" className="boton-secundario" aria-expanded={verMenciones} onClick={() => setVerMenciones(!verMenciones)}>
            {verMenciones ? 'Ocultar' : 'Ver'} {otros.length} {otros.length === 1 ? 'resultado parecido' : 'resultados parecidos'}
          </button>
          {verMenciones && <ul className="productos">{otros.map(fila)}</ul>}
        </>
      )}
    </>
  );
}

/** Etiqueta amarilla: lo más barato de cada tienda. Solo dice cuál gana si se compara un mismo tipo. */
function Etiqueta({ productos, unidad, concreto, errores, pendientes }) {
  if (!unidad) return null;
  const mejor = (t) => productos.filter((p) => p.tienda === t && p.unidad === unidad && p.precioUnidad).sort((a, b) => a.precioUnidad - b.precioUnidad)[0];
  const lados = { M: mejor('M'), H: mejor('H') };
  if (!lados.M && !lados.H) return null;
  const nombreUnidad = NOMBRE_UNIDAD[unidad];

  let titulo;
  if (!lados.M || !lados.H) titulo = `Solo disponible en ${TIENDAS[lados.M ? 'M' : 'H']}`;
  else if (!concreto) titulo = `Lo más barato de cada tienda, por ${nombreUnidad}`;
  else {
    const dif = lados.H.precioUnidad - lados.M.precioUnidad;
    const centimos = Math.round(Math.abs(dif) * 100);
    titulo = centimos === 0
      ? `Cuesta lo mismo en las dos, por ${nombreUnidad}`
      : `${TIENDAS[dif > 0 ? 'M' : 'H']} sale ${centimos >= 100 ? euros(centimos / 100) : `${centimos} ${centimos === 1 ? 'céntimo' : 'céntimos'}`} más barato por ${nombreUnidad}`;
  }
  const falta = (t) => !lados[t] && (errores[t] || pendientes[t]);
  if (falta('M') || falta('H')) titulo = `Lo más barato, por ${nombreUnidad}`;

  return (
    <section className="etiqueta">
      <h1>{titulo}</h1>
      <div className="etiqueta-lados">
        {['M', 'H'].map((t) => (
          <div key={t}>
            <span className="etiqueta-tienda">{TIENDAS[t]}</span>
            <span className={`precio ${lados[t] ? '' : 'sin-precio'}`}>{lados[t] ? eurosUnidad(lados[t].precioUnidad) : pendientes[t] ? 'Buscando…' : errores[t] ? 'Sin datos' : 'No hay'}</span>
            {lados[t] && <span className="etiqueta-nombre">{lados[t].nombre}{lados[t].formato && `, ${lados[t].formato}`}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}
