import { useEffect, useState } from "react";

import cursor from "../../assets/cursor.svg";

const dos = (numero) => String(numero).padStart(2, "0");

const hora = (minutos) => {
  const normalizado = ((minutos % 1440) + 1440) % 1440;
  return `${dos(Math.floor(normalizado / 60))}:${dos(normalizado % 60)}`;
};

const FRANJAS = Array.from({ length: 48 }, (_, indice) => {
  const inicio = indice * 30;
  return {
    izquierda: hora(inicio),
    derecha: hora(inicio + 30),
    claseIzquierda: indice % 2 === 0 ? "box__item" : "box__item_2",
    claseDerecha: indice % 2 === 0 ? "box__item_2" : "box__item",
  };
});

/** Timeline de 24 horas, idéntico al del planner de GM-Citytv. */
const PlannerTimeline = () => {
  const [desplazamiento, setDesplazamiento] = useState("0px");

  useEffect(() => {
    const actualizarCursor = () => {
      const ahora = new Date();
      const minutos = ahora.getHours() * 60 + ahora.getMinutes();
      setDesplazamiento(`${minutos * 2 - 25}px`);
    };

    actualizarCursor();
    const temporizador = setInterval(actualizarCursor, 1000);
    return () => clearInterval(temporizador);
  }, []);

  return (
    <div className="lineTime">
      {Array.from({ length: 47 }).map((_, indice) => (
        <div
          key={indice}
          className="vertical"
          style={{ left: `${(indice + 1) * 60}px` }}
        />
      ))}

      <div className="cursor" style={{ left: desplazamiento }}>
        <img src={cursor} alt="Hora actual" className="img-cursor" />
        <div className="line" />
      </div>

      {FRANJAS.map((franja, indice) => (
        <div className="lineTime__box" key={indice}>
          <p className={franja.claseIzquierda}>{franja.izquierda}</p>
          <p className={franja.claseDerecha}>{franja.derecha}</p>
        </div>
      ))}
    </div>
  );
};

export default PlannerTimeline;
