/**
 * Constructor del manual de usuario de GM-Activos.
 *
 * - Lee los fragmentos HTML de docs/manual/contenido.
 * - Convierte las figuras y tablas declarativas en maquetación real.
 * - Pagina en hojas A4 dentro de Chrome (midiendo cada bloque).
 * - Genera el índice con números de página reales y los índices de figuras.
 * - Exporta el PDF con Page.printToPDF.
 *
 * Uso:
 *   node scripts/manual/construir.mjs
 *   node scripts/manual/construir.mjs --qa 1,2,10,40
 */

import { createServer } from 'node:http';
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  CAPTURAS_DIR,
  CONTENIDO_DIR,
  IMG_DIR,
  MANUAL_DIR,
  ROOT,
  TMP_DIR,
  abrirPagina,
  asegurarDirs,
  Cdp,
  lanzarChrome,
} from './lib.mjs';

const SALIDA_PDF = path.join(MANUAL_DIR, 'GM-Activos-Manual-Usuario.pdf');
const SALIDA_HTML = path.join(MANUAL_DIR, 'manual.html');
const SALIDA_BUILD = path.join(MANUAL_DIR, 'build.json');

function rutaImagen(nombre) {
  if (existsSync(path.join(CAPTURAS_DIR, nombre))) return `capturas/${nombre}`;
  if (existsSync(path.join(IMG_DIR, nombre))) return `img/${nombre}`;
  throw new Error(`No existe la captura ${nombre}`);
}

function leerFragmentos() {
  const archivos = readdirSync(CONTENIDO_DIR)
    .filter((n) => n.endsWith('.html'))
    .sort((a, b) => a.localeCompare(b, 'es'));
  if (!archivos.length) throw new Error('No hay fragmentos en docs/manual/contenido');
  return archivos.map((n) => readFileSync(path.join(CONTENIDO_DIR, n), 'utf8')).join('\n');
}

/** Convierte <figure data-img="…"> en la figura maquetada. */
function transformarFiguras(html) {
  return html.replace(/<figure\b([^>]*)>\s*<\/figure>/g, (marca, atributos) => {
    const img = /data-img="([^"]+)"/.exec(atributos)?.[1];
    const caption = /data-caption="([^"]*)"/.exec(atributos)?.[1] || '';
    if (!img) return marca;
    const src = rutaImagen(img);
    return `<figure class="figure" data-img="${img}" data-caption="${caption}">
      <div class="figure__frame"><img src="${src}" alt="${caption}" /></div>
      <figcaption class="figure__cap"></figcaption>
    </figure>`;
  });
}

/** Convierte <table class="grid" data-caption="…"> en tabla con envoltura. */
function transformarTablas(html) {
  return html.replace(
    /<table\b([^>]*class="grid"[^>]*)>([\s\S]*?)<\/table>/g,
    (marca, atributos, interior) => {
      const caption = /data-caption="([^"]*)"/.exec(atributos)?.[1] || '';
      const sinCaption = interior.replace(/<caption>[\s\S]*?<\/caption>/g, '');
      return `<div class="table-wrap" data-caption="${caption}">
        <table class="grid"><caption></caption>${sinCaption}</table>
      </div>`;
    },
  );
}

const CSS = String.raw`
@page{ size:210mm 297mm; margin:0; }
:root{
  --rojo:#890000; --rojo2:#EB464B; --tinta:#18181b; --gris:#5d6168;
  --linea:#e3e2e0; --papel:#ffffff; --negro:#141414;
}
*{ box-sizing:border-box; }
html{ -webkit-print-color-adjust:exact; print-color-adjust:exact; }
body{ margin:0; font-family:'Segoe UI','Montserrat',system-ui,-apple-system,sans-serif;
  font-size:9.7pt; line-height:1.5; color:var(--tinta); background:#fff; }
h1,h2,h3,h4{ margin:0; font-weight:700; line-height:1.18; }
p{ margin:0; }
ul,ol{ margin:0; padding:0; }
strong{ font-weight:700; }
code{ font-family:'Cascadia Mono',Consolas,monospace; font-size:8.6pt; background:#f2f1ef; padding:.3mm 1.2mm; border-radius:1mm; }

#flow,#measure{ position:absolute; left:-12000px; top:0; }
#flow{ width:178mm; visibility:hidden; }
#measure{ width:178mm; visibility:hidden; }

.page{ width:210mm; height:297mm; background:var(--papel); position:relative; overflow:hidden;
  page-break-after:always; break-after:page; }
.page:last-child{ page-break-after:auto; break-after:auto; }
.page__frame{ position:absolute; inset:0; display:flex; flex-direction:column; padding:16mm 16mm 14mm; }
.page__header{ height:6mm; display:flex; align-items:baseline; justify-content:space-between;
  border-bottom:.4mm solid var(--rojo); padding-bottom:1.4mm; margin-bottom:5mm;
  font-size:7pt; letter-spacing:.07em; text-transform:uppercase; color:var(--gris); }
.page__header b{ color:var(--rojo); }
.page__body{ flex:1; min-height:0; }
.page__footer{ height:6mm; margin-top:4mm; border-top:.35mm solid var(--linea);
  display:flex; align-items:flex-end; justify-content:space-between; font-size:7.2pt; color:var(--gris); }
.page__footer .num{ color:var(--rojo); font-weight:700; }
.page--nofolio .page__header,.page--nofolio .page__footer{ visibility:hidden; }
.page--chapter .page__header{ visibility:hidden; }

.page--cover{ background:var(--negro); color:#fff; }
.cover{ position:absolute; inset:0; padding:24mm 20mm; display:flex; flex-direction:column; justify-content:space-between; z-index:2; }
.cover__top{ display:flex; align-items:center; gap:6mm; position:relative; z-index:2; }
.cover__logo{ height:17mm; background:#fff; padding:2mm 3mm; border-radius:2mm; }
.cover__mid{ position:relative; z-index:2; }
.cover__foot{ position:relative; z-index:2; }
.cover__brand{ font-size:9pt; letter-spacing:.22em; text-transform:uppercase; color:#c9c4c0; }
.cover__bar{ width:44mm; height:1.6mm; background:var(--rojo2); margin-bottom:6mm; }
.cover__kicker{ font-size:10pt; letter-spacing:.3em; text-transform:uppercase; color:#c9c4c0; margin-bottom:5mm; }
.cover__title{ font-size:40pt; line-height:.98; letter-spacing:-.02em; max-width:118mm; }
.cover__title span{ color:var(--rojo2); }
.cover__sub{ margin-top:6mm; font-size:12.6pt; color:#dcd7d3; max-width:112mm; }
.cover__meta{ display:flex; gap:10mm; font-size:8.2pt; color:#a7a19c; margin-top:10mm; }
.cover__meta b{ color:#fff; display:block; font-size:9.2pt; }
.cover__foot{ display:flex; justify-content:space-between; align-items:flex-end; font-size:8pt; color:#8f8a86; position:relative; z-index:2; }
.cover__tri{ position:absolute; right:-82mm; top:58mm; width:196mm; height:196mm; background:var(--rojo); clip-path:polygon(0 0,100% 50%,0 100%); opacity:.95; z-index:0; }

.ficha__title{ font-size:22pt; margin-bottom:2mm; }
.ficha__lead{ color:var(--gris); margin-bottom:8mm; max-width:150mm; }
.ficha__grid{ display:grid; grid-template-columns:1fr 1fr; gap:4.6mm 8mm; }
.ficha__item{ border-left:.8mm solid var(--rojo2); padding:1mm 0 1mm 4mm; }
.ficha__item small{ display:block; font-size:7pt; letter-spacing:.12em; text-transform:uppercase; color:var(--gris); margin-bottom:.7mm; }
.ficha__item strong{ font-size:9.6pt; }

.chapter-open{ height:100%; display:flex; flex-direction:column; justify-content:center; padding-bottom:2mm; }
.chapter-open__part{ font-size:8.2pt; letter-spacing:.3em; text-transform:uppercase; color:var(--rojo); margin-bottom:3.4mm; }
.chapter-open__num{ font-size:72pt; font-weight:800; line-height:.84; color:var(--rojo2); }
.chapter-open__title{ font-size:25pt; max-width:152mm; margin-top:3mm; }
.chapter-open__summary{ margin-top:6mm; font-size:10.8pt; color:var(--gris); max-width:140mm; }
.chapter-open__high{ display:flex; flex-wrap:wrap; gap:2.2mm; margin-top:8mm; }
.chapter-open__high span{ border:.4mm solid var(--linea); border-radius:6mm; padding:1.2mm 3.6mm; font-size:7.8pt; color:var(--gris); }
.chapter-open__rule{ height:1.2mm; width:36mm; background:var(--rojo2); margin:7mm 0 0; }

h2{ font-size:13.6pt; color:var(--rojo); margin:0 0 2.8mm; }
h2 .num{ color:var(--rojo2); margin-right:2.6mm; }
h2.sec{ font-size:14pt; color:var(--rojo); margin:0 0 3mm; }
h2.sec .num{ color:var(--rojo2); margin-right:2.4mm; }
h3.sub{ font-size:10.6pt; margin:4mm 0 1.8mm; }
p{ margin:0 0 3mm; }
.lead{ font-size:10.4pt; color:#333; }
ul.bullets,ol.steps{ list-style:none; }
ul.bullets li{ position:relative; padding-left:5.4mm; margin-bottom:1.4mm; }
ul.bullets{ margin-bottom:3.2mm; }
ul.bullets li::before{ content:''; position:absolute; left:1.2mm; top:2mm; width:2mm; height:2mm; background:var(--rojo2); border-radius:50%; }
ol.steps{ counter-reset:paso; margin-bottom:3.4mm; }
ol.steps li{ position:relative; padding-left:8mm; margin-bottom:2.2mm; }
ol.steps li::before{ counter-increment:paso; content:counter(paso); position:absolute; left:0; top:0;
  width:5.4mm; height:5.4mm; border-radius:50%; background:var(--rojo); color:#fff;
  font-size:7.8pt; font-weight:700; display:flex; align-items:center; justify-content:center; }

.figure{ margin:0 0 4.6mm; page-break-inside:avoid; break-inside:avoid; }
.figure__frame{ border:.4mm solid var(--linea); border-radius:1.4mm; overflow:hidden; background:#faf9f8; }
.figure img{ display:block; width:100%; height:auto; }
.figure__cap{ margin-top:1.8mm; display:flex; gap:2mm; font-size:7.6pt; color:var(--gris); }
.figure__cap b{ color:var(--rojo); white-space:nowrap; }
.dual{ display:grid; grid-template-columns:1fr 1fr; gap:3.6mm; margin-bottom:4.6mm; }
.dual .figure{ margin:0; }

.table-wrap{ margin:0 0 4.6mm; page-break-inside:avoid; }
table.grid{ width:100%; border-collapse:collapse; font-size:8.4pt; }
table.grid caption{ caption-side:top; text-align:left; font-size:7.6pt; color:var(--gris); margin-bottom:1.6mm; }
table.grid caption b{ color:var(--rojo); }
table.grid th{ background:var(--rojo); color:#fff; text-align:left; font-weight:600; padding:1.6mm 2mm; font-size:7.9pt; }
table.grid td{ border-bottom:.3mm solid var(--linea); padding:1.5mm 2mm; vertical-align:top; }
table.grid tr:nth-child(even) td{ background:#faf9f8; }

.callout{ margin:0 0 3.8mm; padding:3mm 3.8mm; border-left:1.2mm solid var(--rojo2);
  background:#fbf6f4; border-radius:0 1.4mm 1.4mm 0; font-size:8.8pt; }
.callout > b:first-child{ display:block; font-size:7.4pt; letter-spacing:.12em; text-transform:uppercase; color:var(--rojo); margin-bottom:.8mm; }
.callout--warning{ border-color:#b3261e; background:#fdf4f2; }
.callout--tip{ border-color:#3c6e47; background:#f3f8f3; }
.callout--tip > b:first-child{ color:#2f5b39; }

.toc__title{ font-size:21pt; margin-bottom:6mm; }
.toc__group{ font-size:7.4pt; letter-spacing:.22em; text-transform:uppercase; color:var(--gris); margin:4.4mm 0 1.4mm; }
.toc__row{ display:flex; align-items:baseline; gap:2mm; font-size:9.2pt; padding:.8mm 0; border-bottom:.25mm dotted #d6d3cf; }
.toc__row--h2{ font-size:8.5pt; color:#3b3b3f; padding-left:6mm; border-bottom:none; }
.toc__row b{ color:var(--rojo); min-width:8mm; }
.toc__row .fill{ flex:1; }
.toc__row .pg{ font-variant-numeric:tabular-nums; color:var(--gris); }
.idx__row{ display:flex; align-items:baseline; gap:2mm; font-size:8.4pt; padding:.7mm 0; border-bottom:.2mm dotted #ddd; }
.idx__row .fill{ flex:1; }
.idx__row .pg{ color:var(--gris); }

.kv{ display:grid; grid-template-columns:36mm 1fr; gap:.6mm 4mm; margin:0 0 3.6mm; font-size:9pt; }
.kv b{ color:var(--gris); font-weight:600; font-size:7.8pt; letter-spacing:.05em; text-transform:uppercase; }
.chips{ display:flex; flex-wrap:wrap; gap:2mm; margin:0 0 3.6mm; }
.chips span{ border:.35mm solid var(--linea); border-radius:5mm; padding:.9mm 3.2mm; font-size:7.9pt; color:var(--gris); }
.small{ font-size:8.1pt; color:var(--gris); }
.avoid{ page-break-inside:avoid; break-inside:avoid; }
`;

function paginadorManual() {
  const MM = 96 / 25.4;
  const PAGE_H = 297 * MM;
  const PAGE_W = 210 * MM;
  const PAD = { top: 16 * MM, bottom: 14 * MM, x: 16 * MM };
  const HEADER = 6 * MM + 5 * MM;
  const FOOTER = 6 * MM + 4 * MM;
  const BODY_H = PAGE_H - PAD.top - PAD.bottom - HEADER - FOOTER - 1 * MM;
  const BODY_W = PAGE_W - PAD.x * 2;

  const flow = document.getElementById('flow');
  const measure = document.getElementById('measure');
  const pagesRoot = document.getElementById('pages');

  const medir = (nodo) => {
    const copia = nodo.cloneNode(true);
    measure.innerHTML = '';
    measure.appendChild(copia);
    const est = getComputedStyle(copia);
    const alto =
      copia.getBoundingClientRect().height +
      (parseFloat(est.marginTop) || 0) +
      (parseFloat(est.marginBottom) || 0);
    measure.innerHTML = '';
    return alto;
  };

  const clonar = (nodo) => nodo.cloneNode(true);

  const figuras = [];
  const tablas = [];
  const mapaFiguras = new Map();
  const mapaTablas = new Map();

  function prepararFigura(bloque, cap, contador) {
    const copia = clonar(bloque);
    contador.fig += 1;
    const numero = `${cap}.${contador.fig}`;
    const capEl = copia.querySelector('.figure__cap');
    const texto = bloque.getAttribute('data-caption') || '';
    if (capEl) capEl.innerHTML = `<b>Figura ${numero}</b><span>${texto}</span>`;
    figuras.push({ numero, titulo: texto, pagina: null });
    mapaFiguras.set(bloque.getAttribute('data-img'), numero);
    copia.dataset.figNumero = numero;
    return copia;
  }

  function prepararTabla(bloque, cap, contador) {
    const copia = clonar(bloque);
    contador.tab += 1;
    const numero = `${cap}.${contador.tab}`;
    const capEl = copia.querySelector('caption');
    const texto = bloque.getAttribute('data-caption') || '';
    if (capEl) capEl.innerHTML = `<b>Tabla ${numero}</b> — ${texto}`;
    tablas.push({ numero, titulo: texto, pagina: null });
    mapaTablas.set(texto, numero);
    copia.dataset.tabNumero = numero;
    return copia;
  }

  function dividirTabla(bloque, disponibles) {
    const filas = Array.from(bloque.querySelectorAll('tbody tr'));
    if (!filas.length) return [clonar(bloque)];
    const tablaCon = (grupo) => {
      const copia = clonar(bloque);
      const cuerpo = copia.querySelector('tbody');
      cuerpo.innerHTML = '';
      grupo.forEach((f) => cuerpo.appendChild(f.cloneNode(true)));
      return copia;
    };
    const altoBase = medir(tablaCon([]));

    const partes = [];
    let grupo = [];
    let usado = altoBase;
    for (const fila of filas) {
      const altoFila = medir(tablaCon([fila])) - altoBase;
      if (grupo.length && usado + altoFila > disponibles) {
        partes.push(grupo);
        grupo = [];
        usado = altoBase;
      }
      grupo.push(fila);
      usado += altoFila;
    }
    if (grupo.length) partes.push(grupo);
    return partes.map((grupoFilas) => tablaCon(grupoFilas));
  }

  function construirPaginas(offset) {
    const paginas = [];
    const entradas = [];
    figuras.length = 0;
    tablas.length = 0;
    mapaFiguras.clear();
    mapaTablas.clear();
    let capitulo = null;
    let pagina = null;
    let contador = { fig: 0, tab: 0 };
    let numeroCapitulo = null;

    const abrir = (extra = {}) => {
      pagina = { blocks: [], numero: paginas.length + 1, usado: 0, ...extra };
      paginas.push(pagina);
      return pagina;
    };

    const colocar = (bloque, alto, forzar = false) => {
      if (!pagina || forzar || pagina.usado + alto > BODY_H) {
        // Si el último bloque de la hoja es un título, se traslada con su
        // contenido para no dejar encabezados huérfanos al pie.
        let huerfano = null;
        let altoHuerfano = 0;
        const previo = pagina?.blocks[pagina.blocks.length - 1];
        if (!forzar && previo && (previo.tagName === 'H2' || previo.tagName === 'H3')) {
          huerfano = pagina.blocks.pop();
          altoHuerfano = medir(huerfano);
          pagina.usado -= altoHuerfano;
        }
        abrir({ encabezado: capitulo?.encabezado || '', contexto: capitulo?.contexto || '' });
        if (huerfano) {
          pagina.blocks.push(huerfano);
          pagina.usado += altoHuerfano;
          if (huerfano.dataset?.toc !== undefined) {
            const indice = Number(huerfano.dataset.toc);
            if (entradas[indice]) entradas[indice].pagina = offset + pagina.numero;
          }
        }
      }
      pagina.blocks.push(bloque);
      pagina.usado += alto;
    };

    for (const seccion of Array.from(flow.children)) {
      const esCapitulo = seccion.classList.contains('chapter') || seccion.classList.contains('appendix');
      if (!esCapitulo) continue;

      const num = seccion.getAttribute('data-num') || '';
      const titulo = seccion.getAttribute('data-title') || '';
      const parte = seccion.getAttribute('data-part') || '';
      const resumen = seccion.getAttribute('data-summary') || '';
      const apendice = seccion.classList.contains('appendix');
      const destacados = (seccion.getAttribute('data-highlights') || '')
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);

      capitulo = {
        encabezado: apendice
          ? `Apéndice ${num} · ${titulo}`
          : `${parte ? 'Parte ' + parte + ' · ' : ''}Capítulo ${num} · ${titulo}`,
        contexto: apendice ? 'Referencia' : 'GM-Activos',
      };
      numeroCapitulo = num;
      contador = { fig: 0, tab: 0 };

      abrir({ ...capitulo, chapter: true });
      pagina.blocks.push({
        _opener: true,
        html: `<div class="chapter-open">
          <div class="chapter-open__part">${apendice ? 'Apéndice' : parte ? 'Parte ' + parte : 'GM-Activos'}</div>
          <div class="chapter-open__num">${num}</div>
          <div class="chapter-open__title">${titulo}</div>
          ${resumen ? `<div class="chapter-open__summary">${resumen}</div>` : ''}
          ${destacados.length ? `<div class="chapter-open__high">${destacados.map((d) => `<span>${d}</span>`).join('')}</div>` : ''}
          <div class="chapter-open__rule"></div>
        </div>`,
        _alto: BODY_H,
      });
      pagina.usado = BODY_H;
      entradas.push({
        nivel: 1,
        num,
        titulo,
        parte,
        pagina: offset + pagina.numero,
      });
      abrir({ ...capitulo });
      pagina.usado = 0;

      let indiceH2 = 0;
      for (const bloque of Array.from(seccion.children)) {
        if (bloque.tagName === 'H2') {
          indiceH2 += 1;
          const copia = clonar(bloque);
          const span = document.createElement('span');
          span.className = 'num';
          span.textContent = `${num}.${indiceH2}`;
          copia.prepend(span);
          const alto = medir(copia);
          const siguiente = bloque.nextElementSibling;
          const altoSiguiente = siguiente ? Math.min(medir(clonar(siguiente)), 40 * MM) : 0;
          if (pagina.usado > 0 && pagina.usado + alto + altoSiguiente > BODY_H) {
            abrir({ ...capitulo });
            pagina.usado = 0;
          }
          entradas.push({
            nivel: 2,
            num: `${num}.${indiceH2}`,
            titulo: copia.textContent.replace(`${num}.${indiceH2}`, '').trim(),
            pagina: offset + pagina.numero,
          });
          copia.dataset.toc = String(entradas.length - 1);
          pagina.blocks.push(copia);
          pagina.usado += alto;
          continue;
        }

        if (bloque.classList?.contains('figure')) {
          const copia = prepararFigura(bloque, numeroCapitulo, contador);
          let alto = medir(copia);
          if (alto > BODY_H) {
            const img = copia.querySelector('img');
            if (img) {
              img.style.maxHeight = `${BODY_H / MM - 16}mm`;
              img.style.width = 'auto';
            }
            alto = medir(copia);
          }
          colocar(copia, alto);
          figuras[figuras.length - 1].pagina = offset + pagina.numero;
          continue;
        }

        if (bloque.classList?.contains('table-wrap')) {
          const copia = prepararTabla(bloque, numeroCapitulo, contador);
          const numeroTabla = `${numeroCapitulo}.${contador.tab}`;
          const texto = bloque.getAttribute('data-caption') || '';
          let alto = medir(copia);
          if (alto > BODY_H) {
            const partes = dividirTabla(bloque, BODY_H - 6 * MM);
            if (partes.length > 1) {
              const primeraPagina = offset + paginas.length + 1;
              partes.forEach((parte, indice) => {
                const cap = parte.querySelector('caption');
                if (cap) {
                  cap.innerHTML = indice === 0 ? `<b>Tabla ${numeroTabla}</b> — ${texto}` : '';
                }
                const altoParte = medir(parte);
                colocar(parte, altoParte, indice > 0);
              });
              tablas[tablas.length - 1].pagina = primeraPagina;
              continue;
            }
          }
          colocar(copia, alto);
          tablas[tablas.length - 1].pagina = offset + pagina.numero;
          continue;
        }

        colocar(clonar(bloque), medir(clonar(bloque)));
      }
    }

    return { paginas, entradas };
  }

  function indiceContenido(entradas) {
    let html = '<div class="toc__title">Contenido</div>';
    let parteActual = null;
    for (const e of entradas) {
      if (e.nivel === 1) {
        if (e.parte !== parteActual) {
          parteActual = e.parte;
          html += `<div class="toc__group">${e.parte ? 'Parte ' + e.parte : 'Apéndices'}</div>`;
        }
        html += `<div class="toc__row"><b>${e.num}</b><span>${e.titulo}</span><span class="fill"></span><span class="pg">${e.pagina}</span></div>`;
      } else {
        html += `<div class="toc__row toc__row--h2"><span>${e.num}</span><span>${e.titulo}</span><span class="fill"></span><span class="pg">${e.pagina}</span></div>`;
      }
    }
    return html;
  }

  function paginasDeIndice(titulo, filas) {
    const porHoja = 26;
    const hojas = [];
    for (let i = 0; i < filas.length; i += porHoja) {
      const grupo = filas.slice(i, i + porHoja);
      hojas.push({
        nofolio: true,
        html:
          `<div class="toc__title" style="font-size:17pt">${titulo}${i ? ' (continuación)' : ''}</div>` +
          grupo
            .map(
              (f) =>
                `<div class="idx__row"><span><b style="color:#890000">${f.numero}</b> ${f.titulo}</span><span class="fill"></span><span class="pg">${f.pagina}</span></div>`,
            )
            .join(''),
      });
    }
    return hojas;
  }

  function render(pagina, total, offsetPagina) {
    const el = document.createElement('div');
    el.className = 'page';
    if (pagina.kind === 'cover') el.classList.add('page--cover');
    if (pagina.nofolio) el.classList.add('page--nofolio');
    if (pagina.chapter) el.classList.add('page--chapter');
    if (!pagina.nofolio) el.dataset.page = String(offsetPagina + pagina.numero);

    if (pagina.kind === 'cover') {
      el.innerHTML = pagina.html;
      return el;
    }

    const frame = document.createElement('div');
    frame.className = 'page__frame';

    if (!pagina.nofolio) {
      const head = document.createElement('header');
      head.className = 'page__header';
      head.innerHTML = `<span>${pagina.encabezado || ''}</span><b>${pagina.contexto || ''}</b>`;
      frame.appendChild(head);
    }

    const body = document.createElement('div');
    body.className = 'page__body';
    if (pagina.html !== undefined) {
      body.innerHTML = pagina.html;
    } else if (pagina.blocks.length === 1 && pagina.blocks[0]._opener) {
      body.style.display = 'flex';
      body.innerHTML = pagina.blocks[0].html;
      if (body.firstElementChild) body.firstElementChild.style.flex = '1';
    } else {
      body.append(...pagina.blocks);
    }
    frame.appendChild(body);

    if (!pagina.nofolio) {
      const foot = document.createElement('footer');
      foot.className = 'page__footer';
      foot.innerHTML = `<span>GM-Activos · Manual de usuario · v1.6</span><span>Página <span class="num">${offsetPagina + pagina.numero}</span> de ${total}</span>`;
      frame.appendChild(foot);
    }

    el.appendChild(frame);
    return el;
  }

  function portada() {
    return {
      kind: 'cover',
      numero: 0,
      html: `<div class="cover">
        <div class="cover__tri"></div>
        <div class="cover__top">
          <img class="cover__logo" src="img/logo-manual.png" alt="GM-Activos" />
          <div class="cover__brand">Gestión Manager · Citytv</div>
        </div>
        <div class="cover__mid">
          <div class="cover__bar"></div>
          <div class="cover__kicker">Manual de usuario</div>
          <div class="cover__title">GM-<span>Activos</span></div>
          <div class="cover__sub">Inventario, custodia de equipos, mantenimiento y operación del almacén, explicados paso a paso.</div>
          <div class="cover__meta">
            <div><b>Versión</b>1.6</div>
            <div><b>Fecha</b>diciembre de 2026</div>
            <div><b>Audiencia</b>Almacenistas del canal</div>
            <div><b>Autor</b>David Bustos Solano</div>
          </div>
        </div>
        <div class="cover__foot">
          <span>Elaborado por David Alexander Bustos Solano · Ingeniero de sistemas</span>
          <span>GM Citytv · Gestión Manager</span>
        </div>
      </div>`,
    };
  }

  function ficha() {
    return {
      nofolio: true,
      numero: 0,
      html: `<div class="ficha">
        <div class="ficha__title">Ficha del documento</div>
        <p class="ficha__lead">Este manual describe el funcionamiento de GM-Activos: inventario de equipos,
        catálogos, mantenimiento, Assignments (custodia), aceptación con cédula y PIN, operación por
        turnos, planner de consulta y herramientas de apoyo.</p>
        <div class="ficha__grid">
          <div class="ficha__item"><small>Título</small><strong>Manual de usuario GM-Activos</strong></div>
          <div class="ficha__item"><small>Versión</small><strong>1.6</strong></div>
          <div class="ficha__item"><small>Fecha</small><strong>Diciembre de 2026</strong></div>
          <div class="ficha__item"><small>Audiencia</small><strong>Almacenistas (rol Almacenista)</strong></div>
          <div class="ficha__item"><small>Sistema</small><strong>GM-Activos · GM Citytv</strong></div>
          <div class="ficha__item"><small>API</small><strong>GM RestApi · MongoDB</strong></div>
          <div class="ficha__item"><small>Rutas</small><strong>http://localhost:5174</strong></div>
          <div class="ficha__item"><small>Autor</small><strong>David Alexander Bustos Solano</strong></div>
        </div>
        <h3 class="sub">Convenciones</h3>
        <ul class="bullets">
          <li><b>Figura N.M</b>: captura real del sistema, numerada por capítulo.</li>
          <li><b>Tabla N.M</b>: resumen de reglas, estados o mensajes.</li>
          <li>Los pasos se numeran en orden y citan los rótulos visibles en pantalla.</li>
          <li><b>Importante</b> y <b>Advertencia</b>: reglas que bloquean o condicionan la operación.</li>
        </ul>
        <h3 class="sub">Alcance</h3>
        <p>El manual refleja el estado funcional del sistema en diciembre de 2026. Las capturas se
        tomaron en el entorno de pruebas; los nombres de personas y equipos son los de ese entorno.</p>
        <p><b>Elaborado por:</b> David Alexander Bustos Solano · Ingeniero de sistemas.</p>
      </div>`,
    };
  }

  function comoUsar() {
    return {
      nofolio: true,
      numero: 0,
      html: `<div class="ficha__title" style="font-size:20pt">Cómo usar este manual</div>
      <p class="lead">El manual sigue el flujo real de trabajo del almacén. Si es su primera vez,
      lea los capítulos 1 a 3 y después vaya al módulo que necesite.</p>
      <h3 class="sub">Partes del manual</h3>
      <div class="table-wrap"><table class="grid"><caption><b>Tabla 0.1</b> — Estructura del manual</caption>
        <thead><tr><th style="width:30mm">Parte</th><th>Contenido</th></tr></thead>
        <tbody>
          <tr><td><b>I. Fundamentos</b></td><td>Qué es GM-Activos, acceso, interfaz y tiempo real.</td></tr>
          <tr><td><b>II. Inventario</b></td><td>Dashboard, equipos, catálogos, imágenes y mantenimiento.</td></tr>
          <tr><td><b>III. Custodia</b></td><td>Assignments, entrega, aceptación con PIN y casos especiales.</td></tr>
          <tr><td><b>IV. Operación</b></td><td>Pendientes, entrega de turno, planner, tareas y chat.</td></tr>
          <tr><td><b>V. Referencia</b></td><td>Errores, glosario, rutas, permisos y modelo de datos.</td></tr>
        </tbody>
      </table></div>
      <h3 class="sub">Cómo leer un procedimiento</h3>
      <ul class="bullets">
        <li><b>Para qué sirve</b>: objetivo de la pantalla o acción.</li>
        <li><b>Antes de empezar</b>: datos, permisos o estados que deben existir.</li>
        <li><b>Pasos</b>: secuencia numerada con la referencia a la figura correspondiente.</li>
        <li><b>Resultado esperado</b>: qué cambia en el sistema al terminar.</li>
        <li><b>Si algo falla</b>: mensajes y salidas seguras.</li>
      </ul>
      <aside class="callout callout--tip"><b>Consejo</b>
      Las pantallas se actualizan solas cuando otro almacenista cambia algo. Si ve
      <b>Reconectando…</b>, espere unos segundos o use el botón de actualizar de la pantalla.</aside>`,
    };
  }

  return (async () => {
    await Promise.all(
      Array.from(flow.querySelectorAll('img')).map(async (img) => {
        if (!img.complete) {
          try {
            await img.decode();
          } catch {
            /* si falla, se mide igual */
          }
        }
      }),
    );
    measure.style.width = BODY_W + 'px';

    const prueba = construirPaginas(0);
    const FILAS_INDICE = 24;
    const hojasIndice = Math.max(1, Math.ceil(prueba.entradas.length / FILAS_INDICE));
    const offset = 3 + hojasIndice;
    const resultado = construirPaginas(offset);

    const indiceFiguras = paginasDeIndice('Índice de figuras', figuras);
    const indiceTablas = paginasDeIndice('Índice de tablas', tablas);
    const extra = indiceFiguras.length + indiceTablas.length;
    const total = offset + resultado.paginas.length + extra;

    pagesRoot.innerHTML = '';
    pagesRoot.appendChild(render(portada(), total, offset));
    pagesRoot.appendChild(render(ficha(), total, offset));
    pagesRoot.appendChild(render(comoUsar(), total, offset));

    const porHoja = FILAS_INDICE;
    for (let i = 0; i < hojasIndice; i += 1) {
      const grupo = resultado.entradas.slice(i * porHoja, (i + 1) * porHoja);
      const html = i === 0
        ? indiceContenido(grupo)
        : `<div class="toc__title" style="font-size:12pt;color:#5d6168">Contenido (continuación)</div>${indiceContenido(grupo).replace('<div class="toc__title">Contenido</div>', '')}`;
      pagesRoot.appendChild(render({ nofolio: true, numero: 0, html }, total, offset));
    }

    for (const pagina of resultado.paginas) {
      pagesRoot.appendChild(render(pagina, total, offset));
    }
    for (const pagina of [...indiceFiguras, ...indiceTablas]) {
      pagesRoot.appendChild(render(pagina, total, offset));
    }

    Array.from(pagesRoot.children).forEach((hoja, indice) => {
      hoja.dataset.qa = String(indice + 1);
    });

    // Referencias cruzadas: <span data-fig="archivo.png"></span>
    document.querySelectorAll('[data-fig]').forEach((nodo) => {
      const numero = mapaFiguras.get(nodo.getAttribute('data-fig'));
      if (numero) nodo.textContent = `Figura ${numero}`;
    });
    document.querySelectorAll('[data-tab]').forEach((nodo) => {
      const numero = mapaTablas.get(nodo.getAttribute('data-tab'));
      if (numero) nodo.textContent = `Tabla ${numero}`;
    });

    window.__buildInfo = {
      totalPaginas: total,
      paginasContenido: resultado.paginas.length,
      hojasIndice,
      offset,
      figuras: figuras.length,
      tablas: tablas.length,
      entradas: resultado.entradas,
    };
    window.__buildReady = true;
  })();
}

function servirRaiz() {
  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.css': 'text/css; charset=utf-8',
  };
  const servidor = createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
    const archivo = path.resolve(ROOT, url);
    if (!archivo.startsWith(ROOT) || !existsSync(archivo)) {
      res.writeHead(404);
      res.end('No encontrado');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(archivo).toLowerCase()] || 'application/octet-stream' });
    res.end(readFileSync(archivo));
  });
  return new Promise((resolver) => {
    servidor.listen(5180, '127.0.0.1', () => resolver(servidor));
  });
}

async function main() {
  asegurarDirs();

  // Logo para la portada
  const logoOrigen = path.join(ROOT, 'src', 'assets', 'Logo-Dashboard.png');
  if (existsSync(logoOrigen)) {
    writeFileSync(path.join(IMG_DIR, 'logo-manual.png'), readFileSync(logoOrigen));
  }

  const fragmentos = transformarTablas(transformarFiguras(leerFragmentos()));

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8" />
<title>GM-Activos · Manual de usuario</title>
<style>${CSS}</style></head>
<body>
<main id="flow">${fragmentos}</main>
<div id="measure"></div>
<div id="pages"></div>
<script>(${paginadorManual.toString()})();</script>
</body></html>`;
  writeFileSync(SALIDA_HTML, html, 'utf8');

  const servidor = await servirRaiz();
  const chrome = await lanzarChrome({ width: 1400, height: 1000 });
  const cdp = await Cdp.conectar(chrome.wsUrl);
  const page = await abrirPagina(cdp, { width: 1400, height: 1000, scale: 1 });

  try {
    await page.nav('http://127.0.0.1:5180/docs/manual/manual.html', { esperarMs: 500 });
    await page.esperarPor('window.__buildReady === true', { timeout: 180000 });
    const info = await page.ev('window.__buildInfo');
    console.log(
      `Páginas: ${info.totalPaginas} · contenido ${info.paginasContenido} · índice ${info.hojasIndice} · figuras ${info.figuras} · tablas ${info.tablas}`,
    );

    const { data } = await page.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      paperWidth: 210 / 25.4,
      paperHeight: 297 / 25.4,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
    });

    // Se escribe primero en un temporal: si el PDF está abierto en un visor
    // (Acrobat, Edge), Windows bloquea el reemplazo y se publica con sufijo.
    const temporalPdf = path.join(TMP_DIR, 'manual.pdf');
    writeFileSync(temporalPdf, Buffer.from(data, 'base64'));

    let archivoFinal = SALIDA_PDF;
    try {
      copyFileSync(temporalPdf, SALIDA_PDF);
    } catch (error) {
      if (error.code !== 'EBUSY' && error.code !== 'EPERM') throw error;
      archivoFinal = path.join(MANUAL_DIR, 'GM-Activos-Manual-Usuario-v1.1.pdf');
      copyFileSync(temporalPdf, archivoFinal);
      console.warn(
        'El PDF principal está abierto en un visor; se generó una copia nueva:',
        archivoFinal,
      );
    }

    writeFileSync(
      SALIDA_BUILD,
      JSON.stringify(
        {
          generadoEn: new Date().toISOString(),
          ...info,
          pdf: path.basename(archivoFinal),
        },
        null,
        2,
      ),
    );

    const pos = process.argv.indexOf('--qa');
    if (pos >= 0 && process.argv[pos + 1]) {
      const pedidas = process.argv[pos + 1].split(',').map((n) => Number(n.trim())).filter(Boolean);
      for (const numero of pedidas) {
        const existe = await page.ev(`!!document.querySelector('.page[data-qa="${numero}"]')`);
        if (!existe) {
          console.log('QA sin hoja:', numero);
          continue;
        }
        await page.ev(`(() => {
          const objetivo = document.querySelector('.page[data-qa="${numero}"]');
          document.querySelectorAll('.page').forEach((p) => { p.style.display = p === objetivo ? 'block' : 'none'; });
          window.scrollTo(0, 0);
          return true;
        })()`);
        await page.send('Emulation.setDeviceMetricsOverride', {
          width: 794,
          height: 1123,
          deviceScaleFactor: 1,
          mobile: false,
        });
        const shot = await page.send('Page.captureScreenshot', { format: 'png' });
        const archivo = path.join(TMP_DIR, `qa-pagina-${numero}.png`);
        writeFileSync(archivo, Buffer.from(shot.data, 'base64'));
        console.log('QA:', archivo);
      }
    }

    console.log('PDF:', archivoFinal, `${(readFileSync(archivoFinal).length / 1024 / 1024).toFixed(1)} MB`);
  } finally {
    cdp.cerrar();
    try {
      chrome.child.kill();
    } catch {
      /* ignorar */
    }
    servidor.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
