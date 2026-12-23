import { TODOS, borrarMovil, clavesPush, enviar, hayBase, mensajeBajada, precioActual, redis } from './_avisos.js';

async function porTandas(elementos, tamano, tarea) {
  for (let i = 0; i < elementos.length; i += tamano) await Promise.all(elementos.slice(i, i + tamano).map(tarea));
}

/** Revisión diaria (la llama Vercel, ver "crons" en vercel.json): avisa de lo que haya bajado. */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }
  if (!hayBase()) {
    res.status(200).json({ activo: false });
    return;
  }

  try {
    // Como mucho una revisión cada 12 horas, la llame quien la llame
    if (!await redis('SET', 'avisos:revision', new Date().toISOString(), 'NX', 'EX', '43200')) {
      res.status(200).json({ hecho: false, motivo: 'Ya se ha revisado hoy' });
      return;
    }

    const moviles = [];
    await porTandas(await redis('SMEMBERS', TODOS), 10, async (clave) => {
      const [datos, precios] = await Promise.all([redis('GET', `avisos:movil:${clave}`), redis('HGETALL', `avisos:precios:${clave}`)]);
      if (!datos) return;
      const base = {};
      for (let i = 0; i < precios.length; i += 2) base[precios[i]] = Number(precios[i + 1]);
      moviles.push({ clave, base, ...JSON.parse(datos) });
    });

    const actuales = new Map();
    const ids = [...new Set(moviles.flatMap((m) => m.productos.map((p) => p.id)))];
    await porTandas(ids, 8, async (id) => actuales.set(id, await precioActual(id)));

    const claves = await clavesPush();
    let avisados = 0;
    await porTandas(moviles, 5, async (m) => {
      try {
        const bajadas = [];
        const cambios = [];
        m.productos.forEach((p) => {
          const hoy = actuales.get(p.id);
          if (!hoy) return;
          const antes = m.base[p.id];
          if (antes && hoy.actual < antes - 0.004) bajadas.push({ ...p, actual: hoy.actual, antes });
          if (antes !== hoy.actual) cambios.push(p.id, String(hoy.actual));
        });
        if (bajadas.length) {
          // Si el envío falla no se guarda el precio, y se vuelve a intentar mañana
          if (!await enviar(m.suscripcion, mensajeBajada(bajadas), claves)) {
            await borrarMovil(m.clave);
            return;
          }
          avisados++;
        }
        if (cambios.length) await redis('HSET', `avisos:precios:${m.clave}`, ...cambios);
      } catch (error) {
        console.error('No se pudo avisar a un móvil:', error);
      }
    });
    const sinPrecio = ids.filter((id) => !actuales.get(id)).length;
    res.status(200).json({ hecho: true, productos: ids.length, sinPrecio, avisados });
  } catch (error) {
    console.error('Error en la revisión:', error);
    res.status(500).json({ error: 'La revisión ha fallado' });
  }
}
