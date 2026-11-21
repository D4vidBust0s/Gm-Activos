/**
 * Fechas y horas del planner de solo lectura.
 *
 * Todo se calcula con la zona horaria local del navegador: nunca se usa
 * `toISOString().slice(0, 10)` para decidir el día, porque en America/Bogota
 * eso puede devolver el día anterior.
 */

export const aFecha = (valor) => {
  if (valor === null || valor === undefined || valor === "") return null;
  const fecha = valor instanceof Date ? new Date(valor.getTime()) : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
};

export const inicioDelDia = (valor) => {
  const fecha = aFecha(valor);
  if (!fecha) return null;
  const dia = new Date(fecha.getTime());
  dia.setHours(0, 0, 0, 0);
  return dia;
};

export const claveDia = (valor) => {
  const dia = inicioDelDia(valor);
  if (!dia) return "";
  const dos = (numero) => String(numero).padStart(2, "0");
  return `${dia.getFullYear()}-${dos(dia.getMonth() + 1)}-${dos(dia.getDate())}`;
};

export const mismoDia = (a, b) => {
  const diaA = inicioDelDia(a);
  const diaB = inicioDelDia(b);
  if (!diaA || !diaB) return false;
  return (
    diaA.getFullYear() === diaB.getFullYear() &&
    diaA.getMonth() === diaB.getMonth() &&
    diaA.getDate() === diaB.getDate()
  );
};

export const rangoCubreFecha = (registros = [], iduser, fecha) => {
  const objetivo = inicioDelDia(fecha);
  if (!objetivo) return false;

  return (Array.isArray(registros) ? registros : []).some((registro) => {
    if (
      String(registro?.Id_Empleado ?? registro?.idempleado ?? "") !==
      String(iduser ?? "")
    ) {
      return false;
    }

    const inicio = inicioDelDia(
      registro?.FechaInicio ?? registro?.fechainicio
    );
    const fin = inicioDelDia(registro?.FechaFinal ?? registro?.fechafinal);
    if (!inicio || !fin) return false;

    return inicio <= objetivo && objetivo <= fin;
  });
};

export const minutosEntreFechas = (inicio, fin) => {
  const desde = aFecha(inicio);
  const hasta = aFecha(fin);
  if (!desde || !hasta) return null;
  const minutos = Math.round((hasta.getTime() - desde.getTime()) / 60000);
  return Number.isFinite(minutos) ? minutos : null;
};

/**
 * Convierte una hora "HH:mm:ss" (o minutos desde medianoche) a Date,
 * usando `fechaBase` para completar el día. Si ya es una fecha completa
 * se devuelve tal cual.
 */
export const normalizarHoraDelDia = (valor, fechaBase = new Date()) => {
  const base = aFecha(fechaBase) ?? new Date();

  if (valor instanceof Date) {
    return aFecha(valor);
  }

  if (typeof valor === "number" && Number.isFinite(valor)) {
    const fecha = new Date(base.getTime());
    fecha.setHours(0, 0, 0, 0);
    fecha.setMinutes(valor);
    return fecha;
  }

  const texto = String(valor ?? "").trim();
  if (!texto) return null;

  const horaSimple = texto.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (horaSimple) {
    const fecha = new Date(base.getTime());
    fecha.setHours(
      Number(horaSimple[1]),
      Number(horaSimple[2]),
      Number(horaSimple[3] ?? 0),
      0
    );
    return fecha;
  }

  return aFecha(texto);
};

export const formatearHoraCorta = (fecha) => {
  const valor = aFecha(fecha);
  if (!valor) return "--:--";
  const dos = (numero) => String(numero).padStart(2, "0");
  return `${dos(valor.getHours())}:${dos(valor.getMinutes())}`;
};

export const formatearFechaPlanner = (fecha) => {
  const valor = inicioDelDia(fecha);
  if (!valor) return "—";
  const texto = valor.toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
