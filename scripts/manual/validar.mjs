/**
 * Valida los fragmentos de docs/manual/contenido antes de maquetar.
 *
 * Comprueba:
 *  - que cada capítulo/apéndice declare data-num, data-title, data-summary y
 *    data-highlights;
 *  - que los data-img existan en capturas/ o img/;
 *  - que no se cuelen etiquetas o atributos fuera del contrato;
 *  - el conteo de palabras por capítulo.
 *
 * Uso: node scripts/manual/validar.mjs
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { CAPTURAS_DIR, CONTENIDO_DIR, IMG_DIR } from './lib.mjs';

const PERMITIDAS = new Set([
  'section',
  'h2',
  'h3',
  'p',
  'ul',
  'ol',
  'li',
  'b',
  'strong',
  'em',
  'span',
  'figure',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'aside',
  'code',
]);

const problemas = [];
const resumen = [];

for (const archivo of readdirSync(CONTENIDO_DIR).filter((n) => n.endsWith('.html')).sort()) {
  const ruta = path.join(CONTENIDO_DIR, archivo);
  if (archivo.startsWith('00-')) continue;
  const html = readFileSync(ruta, 'utf8');

  const etiquetas = [...html.matchAll(/<\/?([a-zA-Z0-9]+)([^>]*)>/g)];
  for (const [, etiqueta] of etiquetas) {
    if (!PERMITIDAS.has(etiqueta.toLowerCase())) {
      problemas.push(`${archivo}: etiqueta no permitida <${etiqueta}>`);
    }
  }

  if (/style=/.test(html)) problemas.push(`${archivo}: contiene style=`);

  const secciones = [...html.matchAll(/<section\b([^>]*)>/g)];
  if (!secciones.length) problemas.push(`${archivo}: no tiene <section>`);
  for (const [, atributos] of secciones) {
    for (const requerido of ['data-num', 'data-title', 'data-summary', 'data-highlights']) {
      if (!atributos.includes(requerido)) {
        problemas.push(`${archivo}: section sin ${requerido}`);
      }
    }
  }

  for (const [, img] of html.matchAll(/data-img="([^"]+)"/g)) {
    if (!existsSync(path.join(CAPTURAS_DIR, img)) && !existsSync(path.join(IMG_DIR, img))) {
      problemas.push(`${archivo}: captura inexistente ${img}`);
    }
  }

  for (const [, tabla] of html.matchAll(/<table\b([^>]*)>/g)) {
    if (!tabla.includes('data-caption')) problemas.push(`${archivo}: tabla sin data-caption`);
    if (!tabla.includes('class="grid"')) problemas.push(`${archivo}: tabla sin class="grid"`);
  }

  for (const [, xref] of html.matchAll(/data-(?:fig|tab)="([^"]+)"/g)) {
    if (xref.endsWith('.png') && !existsSync(path.join(CAPTURAS_DIR, xref)) && !existsSync(path.join(IMG_DIR, xref))) {
      problemas.push(`${archivo}: referencia a captura inexistente ${xref}`);
    }
  }

  const texto = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const palabras = texto ? texto.split(' ').length : 0;
  resumen.push({ archivo, palabras, secciones: secciones.length });
}

console.table(resumen);
if (problemas.length) {
  console.error('\nProblemas encontrados:');
  problemas.forEach((p) => console.error(' -', p));
  process.exit(1);
}
console.log('\nFragmentos válidos.');
