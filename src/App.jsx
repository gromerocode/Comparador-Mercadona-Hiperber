import { useCallback, useEffect } from 'react';
import { List, Search } from 'lucide-react';
import Inicio from './components/Inicio';
import Resultados from './components/Resultados';
import Lista from './components/Lista';
import { ir, useGuardado, useRuta } from './hooks';
import { crearArticulo } from './lib/busqueda';
import { confirmarAlmacen } from './api/mercadona';
import { prepararHiperber } from './api/hiperber';
import { useFavoritos } from './favoritos';

/** Recupera la lista de la versión anterior de la app. */
function listaAnterior() {
  const antigua = JSON.parse(localStorage.getItem('shopping_cart') || '[]');
  return antigua.map((a) => {
    const tienda = a.supermercado === 'Hiperber' ? 'H' : 'M';
    const producto = { id: a.id, tienda, nombre: a.nombre, marca: a.brand || '', precio: a.precio, unidad: null, precioUnidad: null, tamano: null, granel: false, formato: a.formato || '', imagen: a.imagen };
    return { id: a.id, base: tienda, cantidad: a.quantity || 1, hecho: false, M: null, H: null, [tienda]: producto, alternativas: [] };
  });
}

export default function App() {
  const { vista, consulta } = useRuta();
  const [lista, setLista] = useGuardado('ahorrasuper_lista', listaAnterior);
  const [tema, setTema] = useGuardado('ahorrasuper_tema', () => localStorage.getItem('theme') || 'light');

  const favoritos = useFavoritos();

  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'dark' ? '#0E1820' : '#EEF2F5');
  }, [tema]);

  useEffect(() => {
    confirmarAlmacen();
    prepararHiperber();
  }, []);

  const alternar = useCallback((producto, candidatos) => {
    setLista((actual) => {
      const dentro = actual.find((a) => a[producto.tienda]?.id === producto.id);
      return dentro ? actual.filter((a) => a !== dentro) : [...actual, crearArticulo(producto, candidatos)];
    });
  }, [setLista]);

  return (
    <div className={`app vista-${vista}`}>
      <main className="principal">
        {vista !== 'buscar' && (
          <div className="solo-inicio">
            <Inicio lista={lista} favoritos={favoritos} tema={tema} onTema={() => setTema(tema === 'dark' ? 'light' : 'dark')} />
          </div>
        )}
        {vista === 'buscar' && <Resultados consulta={consulta} lista={lista} onAlternar={alternar} favoritos={favoritos} />}
      </main>
      <aside className="lateral" aria-label="Lista de la compra">
        <Lista lista={lista} setLista={setLista} />
      </aside>
      <div className="mensaje-zona" role="status">{favoritos.mensaje && <p className="mensaje">{favoritos.mensaje}</p>}</div>
      <nav className="barra" aria-label="Principal">
        <button type="button" className={vista === 'lista' ? '' : 'activa'} aria-current={vista === 'lista' ? undefined : 'page'} onClick={() => ir('inicio')}>
          <Search size={22} aria-hidden="true" /> Buscar
        </button>
        <button type="button" className={vista === 'lista' ? 'activa' : ''} aria-current={vista === 'lista' ? 'page' : undefined} onClick={() => ir('lista')}>
          <List size={22} aria-hidden="true" /> Lista
          {lista.length > 0 && <span className="globo">{lista.length}</span>}
        </button>
      </nav>
    </div>
  );
}
