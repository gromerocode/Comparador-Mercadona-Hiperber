import { useState } from 'react';
import { DIBUJOS } from '../iconos';

export function Dibujo({ nombre }) {
  const [a, colorA, b, colorB] = DIBUJOS[nombre] || DIBUJOS.otro;
  return (
    <svg className="dibujo" viewBox="0 0 44 52" aria-hidden="true">
      <path d={a} fill={colorA} />
      <path d={b} fill={colorB} />
    </svg>
  );
}

export default function Foto({ src }) {
  const [rota, setRota] = useState(false);
  return (
    <span className="foto">
      {src && !rota ? <img src={src} alt="" loading="lazy" onError={() => setRota(true)} /> : <Dibujo nombre="otro" />}
    </span>
  );
}
