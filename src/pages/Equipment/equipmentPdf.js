/**
 * Reporte PDF de un equipo de GM-Activos (Inventory).
 *
 * Reúne la ficha completa: características, restricciones, observaciones,
 * reservas activas, mantenimientos y la hoja de vida resumida. Es un documento
 * informativo de solo lectura; no modifica el inventario.
 */

import { DESARROLLADOR, MARCA_AGUA } from "../../config/brand";
import { imagenEquipoSrc } from "../../api/equipment";
import { etiquetaEstado, formatearFechaHora } from "../../utils/equipmentView";

const AZUL = [0, 9, 75];
const GRIS = [100, 116, 139];
const TEXTO = [30, 41, 59];
const MARGEN = 12;
const MAX_HISTORIAL = 30;

const valor = (dato, alterno = "—") =>
  String(dato ?? "").trim() || alterno;

const fecha = (dato) => {
  if (!dato) return "—";
  const texto = formatearFechaHora(dato);
  return texto === "Sin registro" ? "—" : texto;
};

const nombreArchivo = (placa) => {
  const limpio = String(placa || "equipo")
    .trim()
    .replace(/[^\w.-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const hoy = new Date().toISOString().slice(0, 10);
  return `Reporte_${limpio || "equipo"}_${hoy}.pdf`;
};

const aDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result);
    lector.onerror = () => reject(new Error("No se pudo leer la imagen"));
    lector.readAsDataURL(blob);
  });

const dimensionesImagen = (url) =>
  new Promise((resolve, reject) => {
    const imagen = new Image();
    imagen.onload = () =>
      resolve({
        width: imagen.naturalWidth || 1,
        height: imagen.naturalHeight || 1,
      });
    imagen.onerror = () => reject(new Error("No se pudo cargar la imagen"));
    imagen.src = url;
  });

const cargarImagen = async (url) => {
  if (!url) return null;

  try {
    const respuesta = await fetch(url);
    if (!respuesta.ok) return null;

    const blob = await respuesta.blob();
    const tipo = String(blob.type || "").toLowerCase();
    const formato = tipo.includes("png")
      ? "PNG"
      : tipo.includes("jpeg") || tipo.includes("jpg")
      ? "JPEG"
      : null;
    if (!formato) return null;

    const dataUrl = await aDataUrl(blob);
    const medidas = await dimensionesImagen(dataUrl);
    return { dataUrl, formato, ...medidas };
  } catch {
    // La imagen es opcional: si falla, el reporte se genera sin ella.
    return null;
  }
};

/**
 * Genera y descarga el PDF del equipo.
 * @param {object} equipo Ficha devuelta por GET /equipment/:id.
 * @param {object} opciones { generadoPor }
 */
export const generarPdfEquipo = async (equipo, { generadoPor = "" } = {}) => {
  if (!equipo) throw new Error("No hay datos del equipo para el reporte");

  const [{ jsPDF }, moduloAutoTable, imagen] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    cargarImagen(imagenEquipoSrc(equipo, "full")),
  ]);
  const autoTable = moduloAutoTable.default ?? moduloAutoTable.autoTable;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const anchoUtil = ancho - MARGEN * 2;
  const placa = valor(equipo.placa, "Equipo sin placa");

  doc.setProperties({
    title: `Reporte de equipo · ${placa}`,
    subject: "Ficha completa del equipo e historial resumido",
    author: DESARROLLADOR,
    creator: MARCA_AGUA,
    keywords: "GM-Activos, inventario, equipo",
  });

  /* Cabecera */
  doc.setFillColor(...AZUL);
  doc.rect(0, 0, ancho, 22, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("GM-Activos", MARGEN, 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Reporte completo del equipo", MARGEN, 17);

  /* Imagen y título */
  let imagenFinal = null;
  if (imagen) {
    const maxAncho = 58;
    const maxAlto = 44;
    const ratio = Math.min(
      maxAncho / imagen.width,
      maxAlto / imagen.height
    );
    imagenFinal = {
      ...imagen,
      w: imagen.width * ratio,
      h: imagen.height * ratio,
    };
  }

  const anchoTexto = imagenFinal
    ? Math.max(60, anchoUtil - imagenFinal.w - 6)
    : anchoUtil;
  let y = 32;

  doc.setTextColor(...AZUL);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  const lineasPlaca = doc.splitTextToSize(placa, anchoTexto);
  doc.text(lineasPlaca, MARGEN, y);
  y += lineasPlaca.length * 7;

  doc.setTextColor(...TEXTO);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const lineasDescripcion = doc.splitTextToSize(
    valor(equipo.descripcion, "Sin descripción registrada."),
    anchoTexto
  );
  doc.text(lineasDescripcion, MARGEN, y);
  y += lineasDescripcion.length * 4.4 + 2;

  doc.setFontSize(8);
  doc.setTextColor(...GRIS);
  doc.text(
    `Generado por ${valor(generadoPor, "GM-Activos")} · ${new Date().toLocaleString(
      "es-CO"
    )}`,
    MARGEN,
    y
  );
  y += 6;

  if (imagenFinal) {
    const x = ancho - MARGEN - imagenFinal.w;
    const yImagen = 28;
    try {
      doc.addImage(
        imagenFinal.dataUrl,
        imagenFinal.formato,
        x,
        yImagen,
        imagenFinal.w,
        imagenFinal.h
      );
      y = Math.max(y, yImagen + imagenFinal.h + 4);
    } catch {
      /* Sin imagen si jsPDF no puede decodificarla */
    }
  }

  const nuevaPaginaSiHaceFalta = (posicion, requerido = 18) => {
    if (posicion + requerido > alto - 18) {
      doc.addPage();
      return 24;
    }
    return posicion;
  };

  const tituloSeccion = (texto, posicion) => {
    const actual = nuevaPaginaSiHaceFalta(posicion, 16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...AZUL);
    doc.text(texto, MARGEN, actual);
    return actual + 4;
  };

  const nota = (texto, posicion) => {
    const actual = nuevaPaginaSiHaceFalta(posicion, 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(90, 100, 120);
    const lineas = doc.splitTextToSize(texto, anchoUtil);
    doc.text(lineas, MARGEN, actual);
    return actual + lineas.length * 4.2 + 5;
  };

  const tabla = (posicion, { head, body, columnStyles, fontSize = 8 }) => {
    const actual = nuevaPaginaSiHaceFalta(posicion, 18);
    autoTable(doc, {
      startY: actual,
      head: head ? [head] : undefined,
      body,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize,
        cellPadding: 1.5,
        overflow: "linebreak",
        textColor: TEXTO,
        valign: "top",
      },
      headStyles: {
        fillColor: AZUL,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize,
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles,
      margin: { top: 24, left: MARGEN, right: MARGEN, bottom: 16 },
    });
    return doc.lastAutoTable.finalY + 6;
  };

  /* Características */
  y = tituloSeccion("Características del equipo", y);
  const caracteristicas = [
    ["Placa", placa],
    ["Estado", etiquetaEstado(equipo)],
    ["Categoría", valor(equipo.categoria?.nombre, "Sin categoría")],
    ["Subcategoría", valor(equipo.subcategoria?.nombre)],
    ["Ubicación", valor(equipo.ubicacion?.nombre, "Sin ubicación")],
    ["Descripción", valor(equipo.descripcion, "Sin descripción")],
    [
      "En custodia",
      equipo.enCustodia
        ? `${valor(equipo.custodia?.codigo, "Custodia")} · ${valor(
            equipo.custodia?.trabajadorNombre,
            "Sin trabajador"
          )}`
        : "No",
    ],
    [
      "Progreso de mantenimiento",
      equipo.progresoMantenimiento === null ||
      equipo.progresoMantenimiento === undefined
        ? "Sin mantenimiento en proceso"
        : `${equipo.progresoMantenimiento}%`,
    ],
    ["Registrado", fecha(equipo.createdAt)],
    ["Última actualización", fecha(equipo.updatedAt)],
    ["Creado por", valor(equipo.creadoPor)],
    ["Actualizado por", valor(equipo.actualizadoPor)],
  ];
  y = tabla(y, {
    body: caracteristicas,
    columnStyles: {
      0: { cellWidth: 52, fontStyle: "bold" },
      1: { cellWidth: anchoUtil - 52 },
    },
    fontSize: 8,
  });

  /* Restricciones */
  y = tituloSeccion("Restricciones de uso", y);
  const restricciones = Array.isArray(equipo.restricciones)
    ? equipo.restricciones
    : [];
  if (restricciones.length === 0) {
    y = nota("Sin restricciones registradas.", y);
  } else {
    y = tabla(y, {
      head: ["#", "Restricción", "Registrada"],
      body: restricciones.map((item, indice) => [
        String(indice + 1),
        valor(item?.texto),
        `${valor(item?.por)} · ${fecha(item?.creadoEn)}`,
      ]),
      columnStyles: {
        0: { cellWidth: 8, halign: "center" },
        1: { cellWidth: 118 },
        2: { cellWidth: anchoUtil - 126 },
      },
    });
  }

  /* Observaciones */
  y = tituloSeccion("Observaciones", y);
  const observaciones = Array.isArray(equipo.observaciones)
    ? equipo.observaciones
    : [];
  if (observaciones.length === 0) {
    y = nota("Sin observaciones registradas.", y);
  } else {
    y = tabla(y, {
      head: ["#", "Observación", "Registrada"],
      body: observaciones.map((item, indice) => [
        String(indice + 1),
        `${valor(item?.texto)}${
          item?.editadoEn ? `\nEditada: ${fecha(item.editadoEn)}` : ""
        }`,
        `${valor(item?.por)} · ${fecha(item?.creadoEn)}`,
      ]),
      columnStyles: {
        0: { cellWidth: 8, halign: "center" },
        1: { cellWidth: 118 },
        2: { cellWidth: anchoUtil - 126 },
      },
    });
  }

  /* Reservas activas */
  y = tituloSeccion("Reservas activas", y);
  const reservas = Array.isArray(equipo.reservasActivas)
    ? equipo.reservasActivas
    : [];
  if (reservas.length === 0) {
    y = nota("Sin reservas activas en este momento.", y);
  } else {
    y = tabla(y, {
      head: ["Origen", "Nombre", "Inicio", "Fin"],
      body: reservas.map((reserva) => [
        `${valor(reserva?.origenTipo)} ${valor(reserva?.origenCodigo, "")}`.trim(),
        valor(reserva?.origenNombre),
        fecha(reserva?.inicio),
        fecha(reserva?.fin),
      ]),
      columnStyles: {
        0: { cellWidth: 32 },
        1: { cellWidth: 66 },
        2: { cellWidth: 44 },
        3: { cellWidth: 44 },
      },
    });
  }

  /* Mantenimientos */
  y = tituloSeccion("Mantenimientos", y);
  const mantenimientos = (Array.isArray(equipo.mantenimientos)
    ? equipo.mantenimientos
    : []
  )
    .slice()
    .sort(
      (a, b) =>
        new Date(b?.iniciadoEn || 0).getTime() -
        new Date(a?.iniciadoEn || 0).getTime()
    );
  if (mantenimientos.length === 0) {
    y = nota("El equipo no tiene mantenimientos registrados.", y);
  } else {
    y = tabla(y, {
      head: [
        "Tipo / descripción",
        "Estado",
        "Técnico",
        "Inicio",
        "Fin",
        "Avance",
        "Pasos",
        "Resultado",
      ],
      body: mantenimientos.map((item) => [
        `${valor(item?.tipo, "Mantenimiento")}${
          item?.descripcion ? `\n${item.descripcion}` : ""
        }`,
        valor(item?.estado),
        valor(item?.tecnico),
        fecha(item?.iniciadoEn),
        item?.finalizadoEn ? fecha(item.finalizadoEn) : "En curso",
        `${Number(item?.progreso) || 0}%`,
        String(Array.isArray(item?.pasos) ? item.pasos.length : 0),
        valor(item?.resultado),
      ]),
      columnStyles: {
        0: { cellWidth: 40 },
        1: { cellWidth: 18 },
        2: { cellWidth: 22 },
        3: { cellWidth: 23 },
        4: { cellWidth: 23 },
        5: { cellWidth: 12 },
        6: { cellWidth: 11 },
        7: { cellWidth: 22 },
      },
      fontSize: 7,
    });
  }

  /* Hoja de vida resumida */
  y = tituloSeccion("Hoja de vida (historial resumido)", y);
  const hojaDeVida = Array.isArray(equipo.hojaDeVida)
    ? equipo.hojaDeVida
    : [];
  if (hojaDeVida.length === 0) {
    y = nota("Sin movimientos registrados en la hoja de vida.", y);
  } else {
    if (hojaDeVida.length > MAX_HISTORIAL) {
      y = nota(
        `Se muestran los últimos ${MAX_HISTORIAL} movimientos de ${hojaDeVida.length}.`,
        y
      );
    }
    const recientes = hojaDeVida.slice(-MAX_HISTORIAL).reverse();
    y = tabla(y, {
      head: ["Fecha", "Movimiento", "Detalle", "Estado", "Por"],
      body: recientes.map((evento) => [
        fecha(evento?.el),
        valor(evento?.titulo || evento?.tipo),
        valor(evento?.detalle),
        evento?.estadoAnterior || evento?.estadoNuevo
          ? `${valor(evento?.estadoAnterior)} → ${valor(evento?.estadoNuevo)}`
          : "—",
        valor(evento?.por, "Sistema"),
      ]),
      columnStyles: {
        0: { cellWidth: 24 },
        1: { cellWidth: 40 },
        2: { cellWidth: 66 },
        3: { cellWidth: 28 },
        4: { cellWidth: 20 },
      },
      fontSize: 7,
    });
  }

  /* Pie de página y encabezado de páginas siguientes */
  const totalPaginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= totalPaginas; pagina += 1) {
    doc.setPage(pagina);

    if (pagina > 1) {
      doc.setFillColor(...AZUL);
      doc.rect(0, 0, ancho, 14, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text(`GM-Activos · ${placa}`, MARGEN, 9);
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...GRIS);
    doc.text(
      "Reporte informativo de solo lectura · no modifica el inventario.",
      MARGEN,
      alto - 8
    );
    doc.setTextColor(148, 163, 184);
    doc.text(MARCA_AGUA, ancho / 2, alto - 8, { align: "center" });
    doc.setTextColor(...GRIS);
    doc.text(
      `Página ${pagina} de ${totalPaginas}`,
      ancho - MARGEN,
      alto - 8,
      { align: "right" }
    );
  }

  doc.save(nombreArchivo(equipo.placa));
};
