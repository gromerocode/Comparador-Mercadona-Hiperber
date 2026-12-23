import { useState } from 'react';
import { BellRing, Download, Moon, Search, Sun } from 'lucide-react';
import { ir } from '../hooks';
import { TIENDAS, euros, tiendaDe, totalPlan } from '../lib/busqueda';
import { useInstalar } from '../instalar';
import { cerrarHoja } from './cerrarHoja';
import Foto, { Dibujo } from './Foto';
import Hoja from './Hoja';

const HABITUALES = [['Leche', 'leche'], ['Huevos', 'huevos'], ['Aceite de oliva', 'aceite'], ['Plátano', 'platano'], ['Pan', 'pan'], ['Yogur', 'yogur']];

export default function Inicio({ lista, avisos, tema, onTema }) {
  const [texto, setTexto] = useState('');
  const [ayuda, setAyuda] = useState(false);
  const [verAvisos, setVerAvisos] = useState(false);
  const { ofrecer, instalar } = useInstalar();
  const tiendas = new Set(lista.map((a) => tiendaDe(a, 'S')));

  return (
    <div className="inicio">
      <header className="cabecera">
        <span className="marca">AhorraSuper</span>
        <button type="button" className="boton-redondo" onClick={onTema} aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
          {tema === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
        </button>
      </header>
      <h1>¿Qué te falta en casa?</h1>
      <form className="buscador-grande" role="search" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) ir('buscar', texto.trim()); }}>
        <label htmlFor="buscar-inicio">Busca en Mercadona y en Hiperber a la vez</label>
        <input id="buscar-inicio" type="search" enterKeyHint="search" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Leche, huevos, aceite…" />
        <button type="submit" aria-label="Buscar"><Search size={20} aria-hidden="true" /></button>
      </form>
      <section>
        <h2>Lo de siempre</h2>
        <div className="habituales">
          {HABITUALES.map(([nombre, dibujo]) => (
            <button type="button" key={nombre} onClick={() => ir('buscar', nombre.toLowerCase())}>
              <Dibujo nombre={dibujo} /> {nombre}
            </button>
          ))}
        </div>
      </section>
      {lista.length > 0 && (
        <button type="button" className="resumen-lista" onClick={() => ir('lista')}>
          <span>
            <strong>Tu lista: {lista.length} {lista.length === 1 ? 'producto' : 'productos'}</strong>
            <span>{tiendas.size > 1 ? 'Repartida entre los dos' : 'Todo en una tienda'}</span>
          </span>
          <span className="precio">{euros(totalPlan(lista, 'S').total)}</span>
        </button>
      )}
      {avisos.vigilados.length > 0 && (
        <button type="button" className="boton-secundario boton-instalar" onClick={() => setVerAvisos(true)}>
          <BellRing size={20} aria-hidden="true" /> {avisos.vigilados.length === 1 ? 'Vigilo el precio de 1 producto' : `Vigilo el precio de ${avisos.vigilados.length} productos`}
        </button>
      )}
      {verAvisos && (
        <Hoja titulo="Avisos de precio" onCerrar={() => setVerAvisos(false)}>
          <h2>Avisos de precio</h2>
          <p>{avisos.vigilados.length ? 'Reviso los precios cada mañana y te aviso si alguno baja.' : 'No vigilas ningún producto.'}</p>
          <ul className="vigilados">
            {avisos.vigilados.map((p) => (
              <li key={p.id}>
                <Foto src={p.imagen} />
                <span className="datos"><span className="nombre">{p.nombre}</span><span className="detalle">{TIENDAS[p.tienda]}{p.formato && `, ${p.formato}`}. {euros(p.precio)} al marcarlo</span></span>
                <button type="button" aria-label={`Dejar de avisarme: ${p.nombre}`} aria-busy={avisos.ocupado === p.id} onClick={() => avisos.alternar(p)}>Quitar</button>
              </li>
            ))}
          </ul>
          <button type="button" className="boton-principal" onClick={cerrarHoja}>Cerrar</button>
        </Hoja>
      )}
      {ofrecer && (
        <button type="button" className="boton-secundario boton-instalar" onClick={() => { if (!instalar()) setAyuda(true); }}>
          <Download size={20} aria-hidden="true" /> Instalar en el móvil
        </button>
      )}
      {ayuda && (
        <Hoja titulo="Instalar AhorraSuper" onCerrar={() => setAyuda(false)}>
          <h2>Instalar AhorraSuper</h2>
          {/iPhone|iPad/i.test(navigator.userAgent) ? (
            <ol className="pasos">
              <li>Abre esta página en Safari.</li>
              <li>Pulsa el botón de compartir.</li>
              <li>Elige «Añadir a pantalla de inicio».</li>
            </ol>
          ) : (
            <ol className="pasos">
              <li>Abre esta página en Chrome.</li>
              <li>Pulsa los tres puntos, arriba a la derecha.</li>
              <li>Elige «Añadir a pantalla de inicio» o «Instalar aplicación».</li>
            </ol>
          )}
          <p>Si ya la tienes instalada, ábrela desde su icono.</p>
          <button type="button" className="boton-principal" onClick={cerrarHoja}>Entendido</button>
        </Hoja>
      )}
    </div>
  );
}
