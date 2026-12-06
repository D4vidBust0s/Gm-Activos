import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";

import { operacionesApi } from "../api/operaciones";
import { useRealtimeEvent } from "../hooks/useRealtimeEvent";
import { actasPorRecibir } from "../utils/operacionesView";
import { OperacionesContext } from "./OperacionesContext";

const EVENTOS_OPERACIONES = [
  "assignment:changed",
  "equipment:changed",
  "equipment-incident:changed",
  "turno:changed",
];

const INTERVALO_RESPALDO_MS = 45000;
const RETARDO_SOCKET_MS = 300;

const leerUsuario = () => {
  try {
    const guardado = localStorage.getItem("userAuth");
    return guardado ? JSON.parse(guardado) : null;
  } catch {
    return null;
  }
};

/**
 * Mantiene al día el resumen de pendientes y el turno del usuario.
 *
 * Se refresca con los eventos de socket (con un pequeño debounce para que una
 * descarga no dispare cinco peticiones) y con un polling de respaldo por si el
 * socket se cae.
 *
 * La verificación del turno es independiente del resumen: si la primera
 * consulta de `turno-actual` falla, la aplicación no puede saber si hay un acta
 * pendiente y la puerta de recepción debe bloquear el acceso, no dejarlo pasar.
 */
export default function OperacionesProvider({ children }) {
  const usuario = useMemo(leerUsuario, []);
  const [resumen, setResumen] = useState(null);
  const [turno, setTurno] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [errorTurno, setErrorTurno] = useState(null);
  const [errorTurnoEstado, setErrorTurnoEstado] = useState(null);
  const [turnoVerificado, setTurnoVerificado] = useState(false);

  const temporizadorRef = useRef(null);
  const activoRef = useRef(true);
  const solicitudRef = useRef(0);
  // Cantidad de actas por recibir de la última carga exitosa. Sirve para avisar
  // cuando entra un turno nuevo y no en la carga inicial.
  const actasPreviasRef = useRef(null);

  const cargar = useCallback(async () => {
    const solicitud = solicitudRef.current + 1;
    solicitudRef.current = solicitud;

    const [resultadoResumen, resultadoTurno] = await Promise.allSettled([
      operacionesApi.getResumen(),
      operacionesApi.getTurnoActual(),
    ]);

    if (!activoRef.current || solicitudRef.current !== solicitud) return;

    if (resultadoResumen.status === "fulfilled") {
      setResumen(resultadoResumen.value ?? null);
      setError(null);
    } else {
      setError(
        resultadoResumen.reason?.message || "No se pudieron cargar los pendientes"
      );
    }

    if (resultadoTurno.status === "fulfilled") {
      const nuevoTurno = resultadoTurno.value ?? null;
      const total = actasPorRecibir(nuevoTurno).length;

      setTurno(nuevoTurno);
      setErrorTurno(null);
      setErrorTurnoEstado(null);
      setTurnoVerificado(true);

      if (actasPreviasRef.current !== null && total > actasPreviasRef.current) {
        toast("Nuevo turno por recibir: la recepción es obligatoria", {
          icon: "🔒",
          duration: 6000,
        });
      }
      actasPreviasRef.current = total;
    } else {
      // Si ya se había verificado el turno, se conserva el último estado
      // conocido: un fallo de red no debe expulsar al usuario.
      setErrorTurno(
        resultadoTurno.reason?.message || "No se pudo verificar el turno"
      );
      setErrorTurnoEstado(resultadoTurno.reason?.status ?? null);
    }

    if (activoRef.current && solicitudRef.current === solicitud) {
      setCargando(false);
    }
  }, []);

  // Reintento explícito de la verificación inicial: limpia el error para que la
  // puerta muestre de nuevo “Verificando…” mientras viaja la petición.
  const reintentarTurno = useCallback(() => {
    setErrorTurno(null);
    setErrorTurnoEstado(null);
    return cargar();
  }, [cargar]);

  const programarCarga = useCallback(() => {
    if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
    temporizadorRef.current = setTimeout(() => {
      temporizadorRef.current = null;
      cargar();
    }, RETARDO_SOCKET_MS);
  }, [cargar]);

  useEffect(() => {
    activoRef.current = true;
    cargar();

    return () => {
      activoRef.current = false;
      if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
    };
  }, [cargar]);

  useEffect(() => {
    const intervalo = setInterval(cargar, INTERVALO_RESPALDO_MS);
    const alEnfocar = () => {
      if (document.visibilityState === "visible") cargar();
    };

    document.addEventListener("visibilitychange", alEnfocar);
    window.addEventListener("focus", alEnfocar);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alEnfocar);
      window.removeEventListener("focus", alEnfocar);
    };
  }, [cargar]);

  useRealtimeEvent(EVENTOS_OPERACIONES, programarCarga);

  // Al (re)conectar el socket hay que recargar: los eventos emitidos mientras
  // la conexión estuvo caída no se reenvían, y sin esto los contadores quedarían
  // viejos hasta el siguiente sondeo.
  useRealtimeEvent("connect", cargar);

  const valor = useMemo(
    () => ({
      usuario,
      resumen,
      turno,
      cargando,
      error,
      errorTurno,
      errorTurnoEstado,
      turnoVerificado,
      recargar: cargar,
      recargarTurno: cargar,
      reintentarTurno,
    }),
    [
      usuario,
      resumen,
      turno,
      cargando,
      error,
      errorTurno,
      errorTurnoEstado,
      turnoVerificado,
      cargar,
      reintentarTurno,
    ]
  );

  return (
    <OperacionesContext.Provider value={valor}>
      {children}
    </OperacionesContext.Provider>
  );
}

OperacionesProvider.propTypes = {
  children: PropTypes.node,
};
