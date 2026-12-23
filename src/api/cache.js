const DURACION = 15 * 60 * 1000;

/** Guarda resultados correctos en sessionStorage durante 15 minutos. Los errores no se guardan. */
export async function conCache(clave, pedir) {
  try {
    const guardado = JSON.parse(sessionStorage.getItem(clave));
    if (guardado && Date.now() - guardado.fecha < DURACION) return guardado.valor;
  } catch { /* caché ilegible o no disponible: se pide de nuevo */ }
  const valor = await pedir();
  try {
    sessionStorage.setItem(clave, JSON.stringify({ fecha: Date.now(), valor }));
  } catch { /* sin espacio: seguimos sin caché */ }
  return valor;
}
