/**
 * Modelo de vista del planner de solo lectura.
 *
 * Toma las mismas fuentes que GM-Citytv (grupos, payroll, turnos, ausencias y
 * sustituciones) y las transforma en filas alineadas para la barra lateral y
 * el listado. No hay estado de escritura ni acciones administrativas.
 */

import {
  ESTADOS_AUSENCIA,
  obtenerEstadoAusencia,
} from "./absenceStatus.js";
import {
  aFecha,
  formatearHoraCorta,
  inicioDelDia,
  mismoDia,
  minutosEntreFechas,
  normalizarHoraDelDia,
} from "./plannerDate.js";

export const VARIANTES_PLANNER = {
  mainplanner: "MainPlanner",
  "mainplanner-plus": "MainPlanner +",
};

/**
 * GM-Citytv reserva tres filas por grupo para que la barra y el listado
 * mantengan la misma altura, incluso cuando un grupo no tiene personal activo.
 */
export const FILAS_MINIMAS_GRUPO = 3;

const texto = (valor) => String(valor ?? "").trim();

const normalizarTexto = (valor) =>
  texto(valor).replace(/\s+/g, " ").toLowerCase();

export const normalizarVariante = (valor) => {
  const normalizado = normalizarTexto(valor);
  if (
    normalizado === "mainplanner-plus" ||
    normalizado === "mainplanner+" ||
    normalizado === "mainplanner +" ||
    normalizado === "mainplanner plus"
  ) {
    return "mainplanner-plus";
  }
  return "mainplanner";
};

export const nombreVariante = (valor) =>
  normalizarVariante(valor) === "mainplanner-plus"
    ? "Main Planner +"
    : "Main Planner";

export const grupoPerteneceAVariante = (grupo, variante) => {
  const esperado = normalizarVariante(variante);
  const valor = normalizarTexto(grupo?.mainplanner);

  if (esperado === "mainplanner-plus") {
    return valor === "mainplanner +" || valor === "mainplanner+";
  }

  return valor === "mainplanner";
};

export const esBalancerName = (nombre) => {
  const normalizado = normalizarTexto(nombre);
  return (
    normalizado === "userbalancer" || /^userbalancer-\d+$/.test(normalizado)
  );
};

export const esBalancerUser = (persona) => {
  if (!persona) return false;
  const cargo = texto(persona.cargo ?? persona.Cargo).toUpperCase();
  if (cargo === "USERBALANCER") return true;
  return esBalancerName(persona.nombres ?? persona.Nombres);
};

export const abreviarNombreBalancer = (nombre) => {
  if (!esBalancerName(nombre)) return texto(nombre);
  const coincidencia = texto(nombre).match(/-(\d+)$/);
  return coincidencia ? `UB-${coincidencia[1]}` : "UB";
};

export const nombreVisiblePersona = (persona) =>
  [abreviarNombreBalancer(persona?.nombres ?? persona?.Nombres), persona?.apellidos ?? persona?.Apellidos]
    .map(texto)
    .filter(Boolean)
    .join(" ");

const buscarPorId = (lista, id) =>
  (Array.isArray(lista) ? lista : []).find(
    (item) => String(item?._id ?? item?.id ?? "") === String(id ?? "")
  );

const colorDeEstado = (clave) =>
  ESTADOS_AUSENCIA.find((estado) => estado.key === clave)?.color ?? "#545454";

const minutosDelTurno = (turno, { programs, programmers, stacks, fechaBase }) => {
  const tipo = texto(turno?.Type);
  const eventName = texto(turno?.Event_name);

  if (tipo === "Null" || eventName === "Null-30") return 30;

  const programa = buscarPorId(programs, eventName || turno?.ID_programa);
  const programmer = buscarPorId(programmers, eventName);

  if (tipo === "Programa" || tipo === "Secondary" || tipo === "Requerimiento") {
    const minutos = minutosEntreFechas(programa?.Start, programa?.End);
    if (minutos && minutos > 0) return minutos;
  }

  if (tipo === "Programmer") {
    const propios = minutosEntreFechas(
      turno?.Inicio_main,
      turno?.Out
    );
    if (propios && propios > 0) return propios;

    const delProgrammer = minutosEntreFechas(
      programmer?.Time_in,
      programmer?.Time_out
    );
    if (delProgrammer && delProgrammer > 0) return delProgrammer;
  }

  if (
    (tipo === "Custom" || tipo === "TimeOut") &&
    turno?.ID_event &&
    turno.ID_event !== "------"
  ) {
    const stack = buscarPorId(stacks, turno.ID_event);
    const minutosStack = Number(stack?.Duration);
    if (Number.isFinite(minutosStack) && minutosStack > 0) {
      return minutosStack;
    }
  }

  const inicio = normalizarHoraDelDia(turno?.Inicio_main, fechaBase);
  const fin = normalizarHoraDelDia(turno?.Out, fechaBase);
  const propios = minutosEntreFechas(inicio, fin);
  return propios && propios > 0 ? propios : null;
};

/**
 * Calcula color, etiqueta, posición y ancho de un turno.
 * La geometría es la del planner de GM-Citytv: 2 px por minuto.
 */
export const calcularBloqueTurno = (
  turno,
  { programs = [], programmers = [], stacks = [], fechaBase = new Date() } = {}
) => {
  if (!turno) return null;

  const tipo = texto(turno.Type);
  const eventName = texto(turno.Event_name);
  const programa = buscarPorId(programs, eventName || turno?.ID_programa);
  const programmer = buscarPorId(programmers, eventName);

  const minutos = minutosDelTurno(turno, {
    programs,
    programmers,
    stacks,
    fechaBase,
  });

  if (!minutos && tipo !== "Null") return null;

  const inicio = normalizarHoraDelDia(turno.Inicio_main, fechaBase);
  const fin = normalizarHoraDelDia(turno.Out, fechaBase);
  const left = inicio
    ? (inicio.getHours() * 60 + inicio.getMinutes()) * 2
    : 0;
  const width = tipo === "Null" ? 60 : Math.max(2, minutos * 2);

  let label = "";
  let color = "#545454";

  if (tipo === "Null") {
    color = "#747474";
  } else if (tipo === "Custom") {
    label = eventName || "Custom";
    color = "#0c0c0c";
  } else if (tipo === "Secondary") {
    label = programa?.nombre || eventName || "—";
    color = programa?.Color || "#b0ffad";
  } else if (tipo === "Programa") {
    label = programa?.nombre || eventName || "—";
    color = programa?.Color || "#0c0c0c";
  } else if (tipo === "Programmer") {
    // Un Programmer eliminado deja turnos del planner sin referencia. El id
    // crudo no aporta nada al almacenista.
    const referenciado = /^[a-f0-9]{24}$/i.test(eventName);
    label =
      programmer?.Nombre ||
      (referenciado ? "Programmer eliminado" : eventName) ||
      "—";
    color = programmer?.Color || turno?.Color || "#0c0c0c";
  } else if (tipo === "TimeOut") {
    label = "TimeOut";
    color = "transparent";
  } else {
    label = eventName || tipo;
    color = turno?.Color || color;
  }

  const textColor = tipo === "Custom" ? "#DADADA" : "#000000";
  const titulo = [label, formatearHoraCorta(inicio), formatearHoraCorta(fin)]
    .filter(Boolean)
    .join(" · ");

  return {
    id: String(turno?._id ?? `${left}-${width}-${label}`),
    tipo,
    label,
    color,
    textColor,
    left,
    width,
    fontSize: width <= 120 ? ".6rem" : ".9rem",
    title: titulo,
  };
};

const reemplazoDePersona = (substitutions, grupoId, personaId, fechaBase) => {
  const reemplazo = (Array.isArray(substitutions) ? substitutions : []).find(
    (item) =>
      String(item?.ID_grupo_der ?? "") === String(grupoId ?? "") &&
      String(item?.ID_user_main ?? "") === String(personaId ?? "") &&
      mismoDia(item?.Fecha_dia, fechaBase)
  );

  if (!reemplazo) return "";
  return abreviarNombreBalancer(
    reemplazo.NombreLeft ?? reemplazo.NombreRight ?? ""
  );
};

/**
 * Construye la vista completa. La misma lista de personas alimenta la barra
 * y el listado, de modo que las filas siempre quedan alineadas.
 */
export const construirVistaPlanner = ({
  groups = [],
  payroll = [],
  shifts = [],
  programs = [],
  programmers = [],
  stacks = [],
  substitutions = [],
  ausencias = {},
  fecha,
  variante = "mainplanner",
} = {}) => {
  const fechaBase = inicioDelDia(fecha) ?? inicioDelDia(new Date());
  const varianteNormalizada = normalizarVariante(variante);

  const grupos = (Array.isArray(groups) ? groups : [])
    .filter((grupo) => grupoPerteneceAVariante(grupo, varianteNormalizada))
    .map((grupo) => {
      const grupoId = String(grupo?._id ?? grupo?.id ?? "");

      const personas = (Array.isArray(payroll) ? payroll : [])
        .filter(
          (persona) =>
            Boolean(persona?.activo) &&
            String(persona?.grupoID ?? persona?.grupo ?? "") === grupoId
        )
        .map((persona) => {
          const id = String(persona?._id ?? persona?.id ?? "");
          const estado = obtenerEstadoAusencia({
            id,
            fecha: fechaBase,
            ausencias,
          });

          const turnos = (Array.isArray(shifts) ? shifts : [])
            .filter(
              (turno) =>
                String(turno?.ID_user ?? "") === id &&
                mismoDia(turno?.Fecha_clave, fechaBase)
            )
            .map((turno) =>
              calcularBloqueTurno(turno, {
                programs,
                programmers,
                stacks,
                fechaBase,
              })
            )
            .filter(Boolean)
            .sort((a, b) => a.left - b.left || a.width - b.width);

          return {
            id,
            nombres: texto(persona?.nombres ?? persona?.Nombres),
            apellidos: texto(persona?.apellidos ?? persona?.Apellidos),
            nombreVisible: nombreVisiblePersona(persona),
            cargo: texto(persona?.cargo ?? persona?.Cargo),
            subGrupo: persona?.subGrupo ?? "",
            esBalancer: esBalancerUser(persona),
            estado,
            turnos,
            reemplazo: reemplazoDePersona(
              substitutions,
              grupoId,
              id,
              fechaBase
            ),
          };
        });

      return {
        id: grupoId,
        nombre: texto(grupo?.nombre) || "Sin nombre",
        logo: grupo?.logo ?? "",
        personas,
      };
    });

  const resumen = grupos.reduce(
    (acumulado, grupo) => {
      grupo.personas.forEach((persona) => {
        acumulado.personas += 1;
        if (persona.estado) acumulado.ausentes += 1;
        if (persona.turnos.length > 0) acumulado.conTurno += 1;
        else acumulado.sinTurno += 1;
        if (persona.reemplazo) acumulado.conReemplazo += 1;
      });
      return acumulado;
    },
    {
      personas: 0,
      ausentes: 0,
      conTurno: 0,
      sinTurno: 0,
      conReemplazo: 0,
    }
  );

  return {
    fecha: fechaBase,
    variante: varianteNormalizada,
    nombreVariante: nombreVariante(varianteNormalizada),
    grupos,
    resumen,
  };
};

export { ESTADOS_AUSENCIA, aFecha, inicioDelDia, mismoDia, colorDeEstado };
