/**
 * Reglas de los adjuntos de un mantenimiento.
 * Los archivos viajan como data URL y se guardan en una colección aparte.
 */

export const MAX_ADJUNTOS = 5;
export const MAX_BYTES = 4 * 1024 * 1024; // 4 MB por archivo

export const EXTENSIONES_ACEPTADAS =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip";

export const TIPOS_IMAGEN = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

export const TIPOS_DOCUMENTO = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
  "application/zip",
  "application/x-zip-compressed",
];

const EXTENSIONES_DOCUMENTO = EXTENSIONES_ACEPTADAS.split(",");

const TIPO_POR_EXTENSION = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".zip": "application/zip",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export const inferirTipo = (nombre) => {
  const limpio = String(nombre ?? "").toLowerCase();
  const extension = Object.keys(TIPO_POR_EXTENSION).find((item) =>
    limpio.endsWith(item)
  );
  return extension ? TIPO_POR_EXTENSION[extension] : "";
};

export const esImagen = (tipo) => TIPOS_IMAGEN.includes(String(tipo ?? ""));

export const esPdf = (tipo) => String(tipo ?? "") === "application/pdf";

export const tipoPermitido = (file) => {
  const tipo = String(file?.type ?? "");
  if (TIPOS_IMAGEN.includes(tipo)) return true;
  if (TIPOS_DOCUMENTO.includes(tipo)) return true;

  // Algunos sistemas no informan el MIME: se valida por extensión.
  const nombre = String(file?.name ?? "").toLowerCase();
  return EXTENSIONES_DOCUMENTO.some((ext) => nombre.endsWith(ext));
};

export const formatearPeso = (bytes) => {
  const numero = Number(bytes);
  if (!Number.isFinite(numero) || numero <= 0) return "—";
  if (numero < 1024) return `${numero} B`;
  if (numero < 1024 * 1024) return `${Math.round(numero / 1024)} KB`;
  return `${(numero / (1024 * 1024)).toFixed(1)} MB`;
};

export const validarAdjunto = (file, cantidadActual = 0) => {
  if (!file) return "Archivo no válido";

  if (cantidadActual >= MAX_ADJUNTOS) {
    return `Máximo ${MAX_ADJUNTOS} adjuntos por mantenimiento`;
  }

  if (file.size > MAX_BYTES) {
    return `"${file.name}" supera los 4 MB`;
  }

  if (!tipoPermitido(file)) {
    return `"${file.name}" no es una imagen o documento permitido`;
  }

  return null;
};

export const leerAdjunto = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const tipo = file.type || inferirTipo(file.name);
      let url = String(reader.result ?? "");

      if (tipo && url.startsWith("data:")) {
        url = url.replace(/^data:[^;]*;/, `data:${tipo};`);
      }

      resolve({
        nombre: file.name,
        tipo,
        url,
        tamano: file.size || 0,
      });
    };

    reader.onerror = () => reject(new Error("No se pudo leer el archivo"));

    reader.readAsDataURL(file);
  });
