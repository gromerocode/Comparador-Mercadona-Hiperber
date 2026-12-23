/**
 * Lógica de búsqueda y comparación. Sin dependencias de React ni del navegador.
 *
 * Producto normalizado:
 * { id, tienda: 'M'|'H', nombre, marca, precio, precioOriginal, unidad, precioUnidad,
 *   tamano, formato, aproximado, granel, imagen }
 */

export const TIENDAS = { M: 'Mercadona', H: 'Hiperber' };
export const otraTienda = (t) => (t === 'M' ? 'H' : 'M');

export const NOMBRE_UNIDAD = { kg: 'kilo', L: 'litro', docena: 'docena', ud: 'unidad', lavado: 'lavado' };

export function normalizar(texto) {
  return (texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'con', 'en', 'al', 'a', 'sin', 'para', 'por']);

function raiz(palabra) {
  if (/^yogh?urt?s?$/.test(palabra) || palabra === 'yogures') return 'yogur';
  if (palabra.length > 4 && /[lnrdz]es$/.test(palabra)) return palabra.slice(0, -2);
  if (palabra.length > 3 && palabra.endsWith('s')) return palabra.slice(0, -1);
  return palabra;
}

export function palabras(texto) {
  return normalizar(texto).split(/[^a-z0-9ñ]+/).filter(Boolean);
}
const raices = (texto) => palabras(texto).filter((p) => !VACIAS.has(p)).map(raiz);

/* ---------- Tamaños y precio por unidad ---------- */

const num = (s) => parseFloat(s.replace(',', '.'));
const redondear = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/** Extrae el tamaño que Hiperber escribe dentro del nombre: "6 x 200ML", "250 G", "12UD", "83Lv". */
export function leerTamano(nombre) {
  const t = normalizar(nombre);
  const lavados = t.match(/(\d+)\s*(?:lv|lavados?)\b/);
  if (lavados) return { unidad: 'lavado', cantidad: +lavados[1] };

  const medida = t.match(/(?:(\d+)\s*(?:ud)?\s*x\s*)?(\d+(?:[.,]\d+)?)\s*(kg|gr?|cl|ml|l)\b(?:\s*x\s*(\d+))?/);
  if (medida) {
    const [, antes, valor, u, despues] = medida;
    const factor = { kg: 1, g: 0.001, gr: 0.001, l: 1, cl: 0.01, ml: 0.001 }[u];
    const cantidad = num(valor) * factor * (+antes || +despues || 1);
    if (cantidad > 0) return { unidad: u === 'kg' || u[0] === 'g' ? 'kg' : 'L', cantidad: redondear(cantidad, 4) };
  }

  const unidades = t.match(/(\d+)\s*(?:uds?|unidades)\b/);
  if (unidades && +unidades[1] > 0) return { unidad: 'ud', cantidad: +unidades[1] };
  return null;
}

export function textoTamano(cantidad, unidad) {
  if (!cantidad) return '';
  const es = (n) => String(redondear(n, 2)).replace('.', ',');
  if (unidad === 'kg') return cantidad < 1 ? `${Math.round(cantidad * 1000)} g` : `${es(cantidad)} kg`;
  if (unidad === 'L') return cantidad < 1 ? `${Math.round(cantidad * 1000)} ml` : `${es(cantidad)} L`;
  if (unidad === 'docena') return `${Math.round(cantidad * 12)} uds.`;
  if (unidad === 'lavado') return `${cantidad} lavados`;
  return cantidad === 1 ? '1 unidad' : `${cantidad} uds.`;
}

const esHuevo = (nombre) => raices(nombre)[0] === 'huevo';

/** Precio por unidad de un producto de Hiperber, corrigiendo los que la tienda publica mal. */
export function precioUnidadHiperber(nombre, precio, publicado, tipo) {
  const granel = /[€e]\s*\/\s*kg/i.test(nombre);
  // El precio ya es por kilo; el que publica la tienda aparte a veces está mal.
  if (granel) return { unidad: 'kg', precioUnidad: precio, tamano: 1, aproximado: false, granel: true };

  const leido = leerTamano(nombre);
  if (leido && leido.unidad === 'ud' && esHuevo(nombre)) {
    leido.unidad = 'docena';
    leido.cantidad /= 12;
  }
  const oficial = { KG: 'kg', LT: 'L', L: 'L' }[(tipo || '').trim().toUpperCase()] || null;
  // Hiperber repite el precio del envase como precio por kilo cuando no lo ha calculado.
  const sinCalcular = !publicado || Math.abs(publicado - precio) < 0.005;

  if (leido && leido.unidad === 'lavado') {
    return { unidad: 'lavado', precioUnidad: redondear(precio / leido.cantidad), tamano: leido.cantidad, aproximado: false, granel: false };
  }
  if (oficial && !sinCalcular) {
    const calculado = redondear(precio / publicado);
    const coincide = leido && leido.unidad === oficial && Math.abs(leido.cantidad - calculado) / calculado < 0.06;
    return { unidad: oficial, precioUnidad: publicado, tamano: coincide ? leido.cantidad : redondear(calculado, 2) || calculado, aproximado: false, granel: false };
  }
  if (leido) {
    return { unidad: leido.unidad, precioUnidad: redondear(precio / leido.cantidad), tamano: leido.cantidad, aproximado: leido.unidad !== 'docena' && Math.abs(leido.cantidad - 1) > 0.001, granel: false };
  }
  if (oficial) return { unidad: oficial, precioUnidad: publicado || precio, tamano: 1, aproximado: false, granel: false };
  return { unidad: null, precioUnidad: null, tamano: null, aproximado: false, granel: false };
}

/** Quita el tamaño del nombre, porque ya se muestra aparte. */
export function limpiarNombre(nombre) {
  const limpio = nombre
    .replace(/[€e]\s*\/\s*kg/gi, '')
    .replace(/\b\d+\s*(?:ud)?\s*x\s*\d+(?:[.,]\d+)?\s*(?:kg|gr?|cl|ml|l)\b/gi, '')
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|gr?|cl|ml|l|lv)\b(?:\s*x\s*\d+\s*(?:uds?)?)?/gi, '')
    .replace(/\b\d+\s*uds?\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!limpio) return nombre;
  return limpio === limpio.toUpperCase() ? limpio[0] + limpio.slice(1).toLowerCase() : limpio;
}

/* ---------- Relevancia ---------- */

const SINONIMOS = { platano: ['banana'], banana: ['platano'], pasta: ['macarron', 'spaghetti', 'espagueti'], espagueti: ['spaghetti'], gamba: ['langostino'], refresco: ['cola'], cola: ['cocacola'] };

// Palabras que van delante del alimento sin cambiar lo que es: "Pechuga de pollo", "Refresco cola".
const CORTES = new Set(['pechuga', 'filete', 'lomo', 'muslo', 'contramuslo', 'ala', 'jamoncito', 'rodaja', 'solomillo', 'medallon', 'taco', 'loncha', 'carne', 'refresco', 'tableta', 'barra', 'barrita', 'bolsa', 'pack', 'cuarto', 'entrecot', 'chuleta', 'costilla', 'cinta', 'suprema', 'cola', 'picada', 'burger', 'hamburguesa', 'escalopin', 'bebida', 'medio', 'media']);
// Tras estas palabras lo que viene es un ingrediente o un sabor, no el producto.
const CORTAN = new Set(['con', 'sabor', 'sin', 'en', 'al', 'para', 'relleno', 'rellenas', 'rellenos', 'rellena']);

// Mismo nombre, otro producto: solo cuentan si se piden expresamente.
const OTRO_PRODUCTO = {
  huevo: ['codorniz', 'chocolate', 'hilado', 'sorpresa', 'cocido'],
  leche: ['condensada', 'evaporada', 'polvo', 'coco', 'corporal', 'limpiadora', 'solar'],
  pan: ['rallado'],
  agua: ['micelar', 'colonia', 'oxigenada', 'peinado', 'destilada', 'termal', 'floral', 'planchado']
};

/** Palabras que dicen qué es el producto, sin ingredientes ni sabores. */
function nucleo(nombre) {
  const salida = [];
  for (const p of palabras(nombre)) {
    if (CORTAN.has(p) && salida.length) break;
    if (!VACIAS.has(p) && !/^\d/.test(p)) salida.push(raiz(p));
  }
  let i = 0;
  while (i < salida.length - 1 && CORTES.has(salida[i])) i++;
  return { primera: salida[0], principal: salida[i], todas: salida };
}

/** 3 = es lo que se busca; 2 = empieza por lo escrito; 1 = solo lo menciona; 0 = no tiene que ver. */
export function relevancia(producto, consulta) {
  const buscadas = raices(consulta);
  if (!buscadas.length) return 0;
  const nombre = raices(producto.nombre);
  const marca = raices(producto.marca);
  const texto = nombre.concat(marca);
  const iguales = (b, p) => p === b || (SINONIMOS[b] || []).includes(p);
  const exacta = (b) => texto.some((p) => iguales(b, p));
  const parcial = (b) => b.length >= 3 && texto.some((p) => p.startsWith(b));

  const todasExactas = buscadas.every(exacta);
  if (!todasExactas && !buscadas.every((b) => exacta(b) || parcial(b))) return 0;

  if (todasExactas && buscadas.every((b) => marca.includes(b))) return 3;
  const n = nucleo(producto.nombre);
  const cabeza = buscadas.some((b) => iguales(b, n.primera) || iguales(b, n.principal));
  const ajeno = (OTRO_PRODUCTO[n.primera] || []).some((w) => nombre.includes(w) && !buscadas.includes(w));
  if (cabeza && ajeno) return 1;
  if (cabeza && todasExactas) return 3;
  if (n.primera && buscadas.some((b) => n.primera.startsWith(b) || (n.principal || '').startsWith(b))) return 2;
  return 1;
}

/* ---------- Tipos (filtros) ---------- */

const TIPOS = [
  ['Entera', /\bentera\b/], ['Semidesnatada', /\bsemidesnatad[ao]s?\b/], ['Desnatada', /\bdesnatad[ao]s?\b/],
  ['Sin lactosa', /\bsin lactosa\b/], ['Sin gluten', /\bsin gluten\b/], ['Sin azúcar', /\bsin azucar|\bzero\b(?! zero)|0% azucar/],
  ['Virgen extra', /\bvirgen extra\b/], ['Virgen', /\bvirgen\b(?! extra)/], ['Girasol', /\bgirasol\b/], ['Oliva', /\boliva\b/],
  ['Camperos', /\bcamper[ao]s?\b/], ['Tamaño XL', /\bxl\b/], ['Tamaño L', /\bl\b/], ['Tamaño M', /\bm\b/], ['Codorniz', /\bcodorniz\b/], ['Cocidos', /\bcocid[ao]s?\b/],
  ['Canarias', /\bcanari(?:as?|o)\b/], ['Macho', /\bmacho\b/],
  ['Integral', /\bintegral(?:es)?\b/], ['Molde', /\bmolde\b/], ['Semillas', /\b(?:semillas?|semillad[ao]|cereales)\b/], ['Tostado', /\btostad[ao]s?\b/], ['Congelado', /\b(?:ultra)?congelad[ao]s?\b/],
  ['Al natural', /\bal natural\b/], ['Natural', /(?<!al )\bnatural(?:es)?\b/], ['Griego', /\bgriegos?\b/], ['Escabeche', /\bescabeche\b/], ['Sin sal', /\b(?:sin|bajo en) sal\b/],
  ['Ligero', /\b(?:light|ligh|liger[ao]s?)\b/], ['Proteínas', /\bproteinas?\b/], ['Fresa', /\bfresas?\b/], ['Limón', /\blimon\b/], ['Naranja', /\bnaranjas?\b/], ['Chocolate', /\bchocolate\b/],
  ['Cápsulas', /\bcapsulas?\b/], ['Molido', /\bmolido\b/], ['Soluble', /\bsoluble\b/], ['En grano', /\bgrano\b/], ['Descafeinado', /\bdescafeinad[ao]\b/],
  ['0,0', /\b0[,.' ]*0\b|\bsin alcohol\b/], ['Tostada', /\btostada\b/], ['Con gas', /\bcon gas\b/],
  ['Pechuga', /\bpechugas?\b/], ['Muslo', /\bmuslos?\b/], ['Picada', /\bpicad[ao]\b/], ['Curado', /(?<!semi)\bcurado\b/], ['Semicurado', /\bsemicurado\b/], ['Tierno', /\btierno\b/], ['Rallado', /\brallado\b/], ['Lonchas', /\blonchas\b/],
  ['Líquido', /\bliquido\b/], ['Polvo', /\bpolvo\b/], ['Calcio', /\bcalcio\b/], ['Casero', /\b(?:caser[ao]|artesan[ao])\b/]
];

const cacheTipos = new Map();
export function tiposDe(producto) {
  if (cacheTipos.has(producto.nombre)) return cacheTipos.get(producto.nombre);
  let t = normalizar(producto.nombre);
  const cerveza = /cerveza/.test(t);
  const huevos = esHuevo(producto.nombre);
  const tipos = TIPOS.filter(([nombre, regla]) => {
    if (nombre === 'Tostada' && !cerveza) return false;
    if (nombre === 'Tostado' && cerveza) return false;
    if (nombre.startsWith('Tamaño') && !huevos) return false;
    return regla.test(t);
  }).map(([nombre]) => nombre);
  cacheTipos.set(producto.nombre, tipos);
  return tipos;
}

/** Filtros útiles para estos resultados: los que separan de verdad unos productos de otros. */
export function filtrosPara(productos, consulta) {
  const cuenta = new Map();
  productos.forEach((p) => tiposDe(p).forEach((t) => cuenta.set(t, (cuenta.get(t) || 0) + 1)));
  const pedidos = tiposDe({ nombre: consulta });
  return [...cuenta]
    .filter(([t, n]) => n >= 2 && n < productos.length && !pedidos.includes(t))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([t]) => t);
}

/* ---------- Resultados ---------- */

/** Unidad para comparar: la que más se repite en las dos tiendas a la vez. */
export function unidadPrincipal(productos) {
  const cuenta = {};
  productos.forEach((p) => {
    if (!p.unidad) return;
    cuenta[p.unidad] ??= { M: 0, H: 0 };
    cuenta[p.unidad][p.tienda]++;
  });
  const nota = ({ M, H }) => Math.min(M, H) * 1000 + M + H;
  return Object.keys(cuenta).sort((a, b) => nota(cuenta[b]) - nota(cuenta[a]))[0] || null;
}

export function ordenar(productos, orden, unidad) {
  const clave = (p) => (orden === 'envase' ? p.precio : p.unidad === unidad && p.precioUnidad ? p.precioUnidad : 1e6 + p.precio);
  return [...productos].sort((a, b) => clave(a) - clave(b));
}

/** Separa el tamaño que se haya escrito: "agua bezoya 5 litros" → "agua bezoya" y 5 L. */
export function separarTamano(consulta) {
  const regla = /(?:\b\d+\s*x\s*)?\b\d+(?:[.,]\d+)?\s*(?:kg|gr?|cl|ml|l|uds?|unidades|lavados)\b/;
  const texto = normalizar(consulta)
    .replace(/(\d)\s*litros?\b/g, '$1l').replace(/(\d)\s*(?:kilos?|kilogramos?)\b/g, '$1kg').replace(/(\d)\s*gramos?\b/g, '$1g');
  const tamano = leerTamano(texto);
  const resto = texto.replace(regla, ' ').replace(/\s+(?:de|en)?\s*$/, '').replace(/\s+/g, ' ').trim();
  return tamano && resto ? { texto: resto, tamano } : { texto: texto.replace(/\s+/g, ' ').trim(), tamano: null };
}

const mismoTamano = (p, t) => {
  const suyo = p.unidad === 'docena' ? { unidad: 'ud', cantidad: p.tamano * 12 } : { unidad: p.unidad, cantidad: p.tamano };
  return suyo.unidad === t.unidad && Math.abs(suyo.cantidad - t.cantidad) / t.cantidad < 0.03;
};

/** Separa lo que se busca de lo que solo menciona la palabra o es de otro tamaño. */
export function clasificar(productos, consultaCompleta) {
  const { texto, tamano } = separarTamano(consultaCompleta);
  const grupos = clasificarPorNombre(productos, texto);
  if (!tamano) return grupos;
  const exactos = grupos.principales.filter((p) => mismoTamano(p, tamano));
  if (!exactos.length) return grupos;
  return { principales: exactos, menciones: [...grupos.principales.filter((p) => !exactos.includes(p)), ...grupos.menciones] };
}

function clasificarPorNombre(productos, consulta) {
  const conNota = productos.map((p) => [p, relevancia(p, consulta)]).filter(([, n]) => n > 0);
  const de = (nota) => conNota.filter(([, n]) => n === nota).map(([p]) => p);
  for (const nota of [3, 2]) {
    if (de(nota).length) return { principales: de(nota), menciones: conNota.filter(([, n]) => n < nota).map(([p]) => p) };
  }
  return { principales: de(1), menciones: [] };
}

/* ---------- Erratas ---------- */

/** Distancia de edición que cuenta como un solo fallo cambiar dos letras de orden ("lehce"). */
export function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * Mercadona ya tolera erratas. Si ninguno de sus resultados contiene lo escrito pero sí
 * una palabra muy parecida, esa es la corrección. Devuelve null si no hay nada que corregir.
 */
export function corregir(consulta, productosMercadona) {
  if (!productosMercadona.length) return null;
  const cuenta = new Map();
  productosMercadona.forEach((p) => new Set(palabras(p.nombre)).forEach((w) => cuenta.set(w, (cuenta.get(w) || 0) + 1)));
  const conocidas = [...cuenta.keys()];
  let cambiada = false;
  const nueva = normalizar(consulta).split(/\s+/).filter(Boolean).map((w) => {
    if (w.length < 4 || VACIAS.has(w)) return w;
    const r = raiz(w);
    if (conocidas.some((c) => raiz(c) === r || c.startsWith(w) || (SINONIMOS[r] || []).includes(raiz(c)))) return w;
    const limite = w.length >= 7 ? 2 : 1;
    const cercana = conocidas
      .filter((c) => c.length >= 4 && distancia(w, c) <= limite)
      .sort((a, b) => distancia(w, a) - distancia(w, b) || cuenta.get(b) - cuenta.get(a))[0];
    if (!cercana || cuenta.get(cercana) < 2) return w;
    cambiada = true;
    return cercana;
  }).join(' ');
  return cambiada ? nueva : null;
}

/* ---------- Equivalentes ---------- */

const RUIDO = new Set(['hacendado', 'alteza', 'brik', 'botella', 'pack', 'lata', 'bote', 'super', 'igp', 'clasica', 'clasico', 'original', 'grande', 'mediano', 'fresco', 'fresca', 'gallina']);
const rasgos = (p) => {
  const marca = new Set(raices(p.marca));
  return new Set(raices(p.nombre).filter((w) => !RUIDO.has(w) && !marca.has(w) && !/^\d/.test(w))
    .map((w) => (w.length > 4 ? w.replace(/[ao]$/, '') : w)));
};

/** Productos de la otra tienda que podrían sustituir a este, del más parecido al menos. */
export function buscarEquivalentes(producto, candidatos) {
  const tipos = tiposDe(producto);
  const a = rasgos(producto);
  const cabeza = nucleo(producto.nombre).principal;
  return candidatos
    .filter((c) => c.tienda !== producto.tienda && c.unidad && c.unidad === producto.unidad)
    .map((c) => {
      const cab = nucleo(c.nombre).principal;
      if (cab !== cabeza && !(SINONIMOS[cabeza] || []).includes(cab)) return null;
      const suyos = tiposDe(c);
      const distintos = tipos.filter((t) => !suyos.includes(t)).length + suyos.filter((t) => !tipos.includes(t)).length;
      const b = rasgos(c);
      const comunes = [...a].filter((w) => b.has(w)).length;
      const parecido = comunes / (a.size + b.size - comunes || 1);
      const granel = c.granel || producto.granel;
      const proporcion = granel ? 1 : Math.max(c.tamano, producto.tamano) / Math.min(c.tamano, producto.tamano);
      if (!(proporcion <= 4)) return null;
      const automatico = distintos === 0 && proporcion <= 1.35 && parecido >= 0.4;
      return { producto: c, automatico, nota: parecido - distintos * 0.5 - (proporcion - 1) * 0.3 };
    })
    .filter(Boolean)
    .sort((x, y) => y.nota - x.nota || x.producto.precioUnidad - y.producto.precioUnidad);
}

/* ---------- Lista de la compra ---------- */

export function crearArticulo(producto, candidatos) {
  const parecidos = buscarEquivalentes(producto, candidatos);
  const otra = otraTienda(producto.tienda);
  const elegido = parecidos.find((e) => e.automatico);
  return {
    id: producto.id,
    base: producto.tienda,
    cantidad: 1,
    hecho: false,
    [producto.tienda]: producto,
    [otra]: elegido ? elegido.producto : null,
    alternativas: parecidos.slice(0, 8).map((e) => e.producto)
  };
}

/** Precio de una unidad del artículo en una tienda. A granel se cobra la misma cantidad que el original. */
export function precioEn(articulo, tienda) {
  const p = articulo[tienda];
  if (!p) return null;
  const original = articulo[articulo.base];
  if (tienda !== articulo.base && (p.granel || original.granel) && p.precioUnidad && original.tamano) {
    return Math.round(p.precioUnidad * original.tamano * 100) / 100;
  }
  return p.precio;
}

export function tiendaDe(articulo, plan) {
  const m = precioEn(articulo, 'M');
  const h = precioEn(articulo, 'H');
  if (m === null) return 'H';
  if (h === null) return 'M';
  if (plan === 'M' || plan === 'H') return plan;
  if (m === h) return articulo.base;
  return m < h ? 'M' : 'H';
}

export function totalPlan(lista, plan) {
  let total = 0;
  let fuera = 0;
  lista.forEach((a) => {
    const t = tiendaDe(a, plan);
    if (plan !== 'S' && t !== plan) fuera++;
    total += precioEn(a, t) * a.cantidad;
  });
  return { total: Math.round(total * 100) / 100, fuera };
}

export const euros = (n) => `${n.toFixed(2).replace('.', ',')} €`;
export function eurosUnidad(n) {
  return `${n < 0.1 ? n.toFixed(3).replace('.', ',') : n.toFixed(2).replace('.', ',')} €`;
}
