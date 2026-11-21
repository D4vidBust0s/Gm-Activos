import { useRef, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2";
import { FiDownload, FiEye, FiPaperclip, FiRefreshCw, FiX } from "react-icons/fi";

import {
  equipmentApi,
  maintenanceAttachmentSrc,
} from "../../api/equipment";
import { API_URL } from "../../api/client";
import {
  EXTENSIONES_ACEPTADAS,
  MAX_ADJUNTOS,
  esImagen,
  esPdf,
  formatearPeso,
  inferirTipo,
  leerAdjunto,
  validarAdjunto,
} from "../../utils/equipmentAttachments";

const srcDeAdjunto = (adjunto, equipoId, mantenimientoId) => {
  const url = String(adjunto?.url ?? "");

  if (url.startsWith("data:") || url.startsWith("http")) return url;

  if (adjunto?.id && equipoId && mantenimientoId) {
    return maintenanceAttachmentSrc(
      equipoId,
      mantenimientoId,
      adjunto.id
    );
  }

  return url ? `${API_URL}${url}` : "";
};

export default function MaintenanceAttachments({
  modo = "local",
  equipoId,
  mantenimientoId,
  pasoId = null,
  adjuntos = [],
  onChange,
  onReload,
  disabled = false,
  soloImagenes = false,
  titulo = "Adjuntos",
}) {
  const inputRef = useRef(null);
  const reemplazoRef = useRef(null);
  const [reemplazoId, setReemplazoId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const esRemoto = modo === "remoto";

  const agregarArchivos = async (evento) => {
    const archivos = Array.from(evento.target.files || []);
    evento.target.value = "";
    if (archivos.length === 0) return;

    const nuevos = [];
    for (const archivo of archivos) {
      const error = validarAdjunto(archivo, adjuntos.length + nuevos.length);
      if (error) {
        toast.error(error);
        continue;
      }

      if (soloImagenes && !esImagen(archivo.type || inferirTipo(archivo.name))) {
        toast.error(`"${archivo.name}" no es una imagen`);
        continue;
      }

      try {
        nuevos.push({
          ...(await leerAdjunto(archivo)),
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        });
      } catch {
        toast.error(`No se pudo leer "${archivo.name}"`);
      }
    }

    if (nuevos.length === 0) return;

    if (!esRemoto) {
      onChange?.([...adjuntos, ...nuevos]);
      return;
    }

    setOcupado(true);
    try {
      await equipmentApi.addMaintenanceAttachments(
        equipoId,
        mantenimientoId,
        nuevos,
        pasoId
      );
      toast.success("Adjunto(s) agregado(s)");
      await onReload?.();
    } catch (err) {
      toast.error(err?.message || "No se pudieron agregar los adjuntos");
    } finally {
      setOcupado(false);
    }
  };

  const quitar = async (adjunto, indice) => {
    if (esRemoto) {
      const confirmacion = await Swal.fire({
        title: "Eliminar adjunto",
        text: `¿Eliminar "${adjunto.nombre}"?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Eliminar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#890000",
      });
      if (!confirmacion.isConfirmed) return;

      setOcupado(true);
      try {
        await equipmentApi.deleteMaintenanceAttachment(
          equipoId,
          mantenimientoId,
          adjunto.id
        );
        toast.success("Adjunto eliminado");
        await onReload?.();
      } catch (err) {
        toast.error(err?.message || "No se pudo eliminar el adjunto");
      } finally {
        setOcupado(false);
      }
      return;
    }

    onChange?.(adjuntos.filter((_, posicion) => posicion !== indice));
  };

  const renombrar = async (adjunto, indice) => {
    const resultado = await Swal.fire({
      title: "Renombrar adjunto",
      input: "text",
      inputValue: adjunto.nombre,
      inputLabel: "Nombre del archivo",
      showCancelButton: true,
      confirmButtonText: "Guardar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
      inputValidator: (valor) =>
        String(valor ?? "").trim() ? undefined : "Escribe un nombre",
    });

    if (!resultado.isConfirmed) return;
    const nombre = String(resultado.value).trim();

    if (!esRemoto) {
      onChange?.(
        adjuntos.map((item, posicion) =>
          posicion === indice ? { ...item, nombre } : item
        )
      );
      return;
    }

    setOcupado(true);
    try {
      await equipmentApi.updateMaintenanceAttachment(
        equipoId,
        mantenimientoId,
        adjunto.id,
        { nombre }
      );
      toast.success("Adjunto renombrado");
      await onReload?.();
    } catch (err) {
      toast.error(err?.message || "No se pudo renombrar el adjunto");
    } finally {
      setOcupado(false);
    }
  };

  const pedirReemplazo = (adjunto) => {
    setReemplazoId(adjunto.id ?? adjunto.nombre);
    reemplazoRef.current?.click();
  };

  const reemplazarArchivo = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo || !reemplazoId) return;

    const error = validarAdjunto(archivo, 0);
    if (error) {
      toast.error(error);
      setReemplazoId(null);
      return;
    }

    if (soloImagenes && !esImagen(archivo.type || inferirTipo(archivo.name))) {
      toast.error(`"${archivo.name}" no es una imagen`);
      setReemplazoId(null);
      return;
    }

    setOcupado(true);
    try {
      const leido = await leerAdjunto(archivo);

      if (!esRemoto) {
        onChange?.(
          adjuntos.map((item) =>
            (item.id ?? item.nombre) === reemplazoId
              ? { ...leido, nombre: leido.nombre }
              : item
          )
        );
        toast.success("Archivo reemplazado");
        return;
      }

      await equipmentApi.updateMaintenanceAttachment(
        equipoId,
        mantenimientoId,
        reemplazoId,
        { archivo: leido }
      );
      toast.success("Archivo reemplazado");
      await onReload?.();
    } catch (err) {
      toast.error(err?.message || "No se pudo reemplazar el archivo");
    } finally {
      setOcupado(false);
      setReemplazoId(null);
    }
  };

  const previsualizar = (adjunto) => {
    const src = srcDeAdjunto(adjunto, equipoId, mantenimientoId);
    if (!src) {
      toast.error("El archivo no está disponible");
      return;
    }

    if (esImagen(adjunto.tipo) || esPdf(adjunto.tipo)) {
      setPreview({ ...adjunto, src });
      return;
    }

    window.open(src, "_blank", "noopener,noreferrer");
  };

  const total = adjuntos.length;

  return (
    <div className="maintenance-attachments">
      <div className="maintenance-attachments__head">
        <span>
          <FiPaperclip aria-hidden="true" /> {titulo} ({total}/{MAX_ADJUNTOS})
        </span>
        <button
          type="button"
          className="equipment-btn equipment-btn--ghost equipment-btn--sm"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || ocupado || total >= MAX_ADJUNTOS}
        >
          {soloImagenes ? "Agregar imagen" : "Adjuntar imagen o documento"}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={
            soloImagenes
              ? "image/jpeg,image/png,image/webp,image/gif"
              : `image/jpeg,image/png,image/webp,image/gif,${EXTENSIONES_ACEPTADAS}`
          }
          onChange={agregarArchivos}
          hidden
        />
        <input
          ref={reemplazoRef}
          type="file"
          accept={
            soloImagenes
              ? "image/jpeg,image/png,image/webp,image/gif"
              : `image/jpeg,image/png,image/webp,image/gif,${EXTENSIONES_ACEPTADAS}`
          }
          onChange={reemplazarArchivo}
          hidden
        />
      </div>

      {total === 0 ? (
        <p className="maintenance-attachments__empty">
          Sin adjuntos. Puedes agregar hasta {MAX_ADJUNTOS} imágenes o
          documentos de máximo 4 MB.
        </p>
      ) : (
        <ul className="maintenance-attachments__list">
          {adjuntos.map((adjunto, indice) => (
            <li key={adjunto.id ?? `${adjunto.nombre}-${indice}`}>
              <span className="maintenance-attachments__icon" aria-hidden="true">
                {esImagen(adjunto.tipo) ? "🖼️" : esPdf(adjunto.tipo) ? "📕" : "📄"}
              </span>
              <span className="maintenance-attachments__name" title={adjunto.nombre}>
                {adjunto.nombre}
                <small>{formatearPeso(adjunto.tamano)}</small>
              </span>
              <span className="maintenance-attachments__actions">
                <button
                  type="button"
                  className="equipment-link-btn"
                  onClick={() => previsualizar(adjunto)}
                  disabled={ocupado}
                  title="Previsualizar"
                >
                  <FiEye aria-hidden="true" /> Ver
                </button>
                <button
                  type="button"
                  className="equipment-link-btn"
                  onClick={() => renombrar(adjunto, indice)}
                  disabled={ocupado}
                >
                  Renombrar
                </button>
                <button
                  type="button"
                  className="equipment-link-btn"
                  onClick={() => pedirReemplazo(adjunto)}
                  disabled={ocupado}
                >
                  <FiRefreshCw aria-hidden="true" /> Reemplazar
                </button>
                <button
                  type="button"
                  className="equipment-link-btn equipment-link-btn--danger"
                  onClick={() => quitar(adjunto, indice)}
                  disabled={ocupado}
                >
                  Quitar
                </button>
                <a
                  className="equipment-link-btn"
                  href={srcDeAdjunto(adjunto, equipoId, mantenimientoId)}
                  download={adjunto.nombre}
                  title="Descargar"
                >
                  <FiDownload aria-hidden="true" />
                </a>
              </span>
            </li>
          ))}
        </ul>
      )}

      {preview && (
        <div
          className="equipment-modal-backdrop"
          onMouseDown={() => setPreview(null)}
        >
          <div
            className="maintenance-attachment-preview"
            role="dialog"
            aria-modal="true"
            onMouseDown={(evento) => evento.stopPropagation()}
          >
            <header>
              <strong>{preview.nombre}</strong>
              <button
                type="button"
                className="equipment-icon-btn"
                onClick={() => setPreview(null)}
                title="Cerrar vista previa"
              >
                <FiX />
              </button>
            </header>
            {esImagen(preview.tipo) ? (
              <img src={preview.src} alt={preview.nombre} />
            ) : (
              <iframe src={preview.src} title={preview.nombre} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

MaintenanceAttachments.propTypes = {
  modo: PropTypes.oneOf(["local", "remoto"]),
  equipoId: PropTypes.string,
  mantenimientoId: PropTypes.string,
  pasoId: PropTypes.string,
  adjuntos: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      nombre: PropTypes.string,
      tipo: PropTypes.string,
      tamano: PropTypes.number,
      url: PropTypes.string,
    })
  ),
  onChange: PropTypes.func,
  onReload: PropTypes.func,
  disabled: PropTypes.bool,
  soloImagenes: PropTypes.bool,
  titulo: PropTypes.string,
};
