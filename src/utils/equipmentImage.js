/**
 * Carga de la imagen de un equipo y generación de su miniatura.
 *
 * La imagen completa y la miniatura se guardan como data URL en el backend.
 * Así los listados pueden pedir solo la miniatura y la ficha la imagen grande.
 */

export const MAX_IMAGEN_BYTES = 4 * 1024 * 1024;
export const TIPOS_IMAGEN = ["image/jpeg", "image/png", "image/webp"];

export const formatearPeso = (bytes) => {
  const valor = Number(bytes) || 0;
  if (valor < 1024) return `${valor} B`;
  if (valor < 1024 * 1024) return `${(valor / 1024).toFixed(0)} KB`;
  return `${(valor / (1024 * 1024)).toFixed(1)} MB`;
};

export const validarArchivoImagen = (archivo) => {
  if (!archivo) return "Selecciona una imagen";
  if (!TIPOS_IMAGEN.includes(archivo.type)) {
    return "La imagen debe ser JPG, PNG o WebP";
  }
  if (archivo.size > MAX_IMAGEN_BYTES) {
    return `La imagen no puede superar ${formatearPeso(MAX_IMAGEN_BYTES)}`;
  }
  return null;
};

const leerDataUrl = (archivo) =>
  new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result ?? ""));
    lector.onerror = () => reject(new Error("No se pudo leer la imagen"));
    lector.readAsDataURL(archivo);
  });

const cargarImagen = (dataUrl) =>
  new Promise((resolve, reject) => {
    const imagen = new Image();
    imagen.onload = () => resolve(imagen);
    imagen.onerror = () => reject(new Error("No se pudo interpretar la imagen"));
    imagen.src = dataUrl;
  });

const redimensionar = (imagen, maximo, calidad) => {
  const escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height));
  const ancho = Math.max(1, Math.round(imagen.width * escala));
  const alto = Math.max(1, Math.round(imagen.height * escala));

  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;

  const contexto = canvas.getContext("2d");
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(0, 0, ancho, alto);
  contexto.drawImage(imagen, 0, 0, ancho, alto);

  return canvas.toDataURL("image/jpeg", calidad);
};

/**
 * Devuelve { imagen, imagenMiniatura, error }.
 * La imagen principal se limita a 1600 px y la miniatura a 320 px.
 */
export const leerImagenEquipo = async (archivo) => {
  const error = validarArchivoImagen(archivo);
  if (error) return { imagen: null, imagenMiniatura: null, error };

  try {
    const original = await leerDataUrl(archivo);
    const cargada = await cargarImagen(original);

    const imagen = redimensionar(cargada, 1600, 0.82);
    const imagenMiniatura = redimensionar(cargada, 320, 0.7);

    return {
      imagen: { dataUrl: imagen, nombre: archivo.name, tipo: "image/jpeg" },
      imagenMiniatura: {
        dataUrl: imagenMiniatura,
        nombre: archivo.name,
        tipo: "image/jpeg",
      },
      error: null,
    };
  } catch (err) {
    return {
      imagen: null,
      imagenMiniatura: null,
      error: err?.message || "No se pudo procesar la imagen",
    };
  }
};
