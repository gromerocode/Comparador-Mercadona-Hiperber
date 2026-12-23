/**
 * Promociones de Hiperber por llevarse varias unidades. No cambian el precio de una sola,
 * así que la tienda solo las publica como texto. Devuelve { texto, factor }, donde factor
 * es lo que cuesta cada unidad de media respecto al precio normal, o null si no hay.
 */
export function leerPromocion(ofertas, ahora = Date.now()) {
  for (const o of ofertas || []) {
    if (Date.parse(o.from) > ahora || Date.parse(o.to) < ahora) continue;
    const texto = (o.shortDescription || '').replace(/\s+/g, ' ').trim();

    const lleva = texto.match(/pague (\d+) unidad\w* y ll[eé]vese (\d+)/i);
    if (lleva) {
      const [paga, recibe] = [+lleva[1], +lleva[2]];
      if (paga > 0 && recibe > paga) return { texto: `Paga ${paga} y llévate ${recibe}`, factor: paga / recibe };
      continue;
    }
    const segunda = texto.match(/descuento de (\d+(?:[.,]\d+)?)\s*% en la (\d+)/i);
    if (segunda) {
      const [descuento, unidad] = [parseFloat(segunda[1].replace(',', '.')), +segunda[2]];
      // La tienda publica algunas con un 1 % o un 2 %, que son errores o no merecen aviso
      if (descuento >= 5 && descuento <= 100 && unidad > 1) return { texto: `${unidad}.ª unidad con un ${descuento} % menos`, factor: (unidad - descuento / 100) / unidad };
      continue;
    }
    // "Oferta Descuento" ya se ve en el precio. Cualquier otra se enseña tal cual
    if (texto && !/^oferta( descuento)?$/i.test(texto)) return { texto: texto.slice(0, 80), factor: null };
  }
  return null;
}
