/**
 * Utilidades del manual de usuario.
 *
 * - Rutas del proyecto y de las herramientas externas (Chrome, mongosh, tools).
 * - Lanzamiento de Chrome headless con CDP y una clase mínima de página.
 * - Helpers de interacción (clic por texto, escribir, esperar, capturar).
 *
 * No agrega dependencias: usa el WebSocket y fetch nativos de Node 22+.
 */

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MANUAL_DIR = path.join(ROOT, 'docs', 'manual');
export const CAPTURAS_DIR = path.join(MANUAL_DIR, 'capturas');
export const IMG_DIR = path.join(MANUAL_DIR, 'img');
export const CONTENIDO_DIR = path.join(MANUAL_DIR, 'contenido');
export const TMP_DIR = path.join(ROOT, '.tmp-manual');

export const CHROME =
  process.env.MANUAL_CHROME ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const MONGOSH =
  process.env.MANUAL_MONGOSH || 'C:\\mongosh-1.10.3-win32-x64\\bin\\mongosh.exe';
export const MONGODUMP =
  process.env.MANUAL_MONGODUMP || 'C:\\mongodb-database-tools\\bin\\mongodump.exe';
export const MONGORESTORE =
  process.env.MANUAL_MONGORESTORE || 'C:\\mongodb-database-tools\\bin\\mongorestore.exe';

export const API_REAL = 'http://127.0.0.1:3000/api';
export const API_MANUAL = 'http://127.0.0.1:3001/api';
export const WEB_MANUAL = 'http://localhost:5175';
export const DB_NAME = 'GestionManagerCitytv';
export const DB_MANUAL = 'GestionManagerCitytv_manual';
export const DB_URI = 'mongodb://127.0.0.1:27017';
export const GM_RESTAPI = path.resolve(ROOT, '..', 'GM-RestApi');

export const VIEWPORT = { width: 1440, height: 900 };
export const SCALE = 2;

export function asegurarDirs() {
  for (const dir of [MANUAL_DIR, CAPTURAS_DIR, IMG_DIR, CONTENIDO_DIR, TMP_DIR]) {
    mkdirSync(dir, { recursive: true });
  }
}

export function run(cmd, args, { cwd, env } = {}) {
  return execFileSync(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
}

export function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function esperarHttp(url, { timeout = 60000, intervalo = 500 } = {}) {
  const limite = Date.now() + timeout;
  let ultimoError = 'sin intentos';
  while (Date.now() < limite) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (r.ok || r.status === 404) return true;
      ultimoError = `HTTP ${r.status}`;
    } catch (error) {
      ultimoError = error.message;
    }
    await esperar(intervalo);
  }
  throw new Error(`No respondió ${url} en ${timeout} ms (${ultimoError})`);
}

export function matarProceso(pid) {
  if (!pid) return;
  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    /* ya no existe */
  }
}

/** Ejecuta un script de mongosh y devuelve la salida. */
export function mongosh(dbName, script) {
  const uri = `${DB_URI}/${dbName}`;
  return run(MONGOSH, [uri, '--quiet', '--eval', script]);
}

/** Ejecuta un script de mongosh y devuelve el JSON que imprime `print(...)`. */
export function mongoshJson(dbName, script) {
  const salida = mongosh(dbName, script);
  const linea = salida
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .pop();
  return linea ? JSON.parse(linea) : null;
}

// ---------------------------------------------------------------------------
// Chrome / CDP
// ---------------------------------------------------------------------------

export async function lanzarChrome({
  perfil = path.join(TMP_DIR, 'chrome-perfil'),
  width = VIEWPORT.width,
  height = VIEWPORT.height,
} = {}) {
  if (existsSync(perfil)) {
    rmSync(perfil, { recursive: true, force: true });
  }
  mkdirSync(perfil, { recursive: true });

  const child = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${perfil}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--disable-extensions',
      '--force-device-scale-factor=1',
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: 'ignore', detached: false },
  );

  const archivo = path.join(perfil, 'DevToolsActivePort');
  const limite = Date.now() + 30000;
  while (!existsSync(archivo)) {
    if (Date.now() > limite) throw new Error('Chrome no escribió DevToolsActivePort');
    await esperar(200);
  }

  let puerto = 0;
  let rutaWs = '';
  while (!puerto || !rutaWs) {
    const lineas = readFileSync(archivo, 'utf8').split(/\r?\n/).filter(Boolean);
    puerto = Number(lineas[0]);
    rutaWs = lineas[1] || '';
    if (!puerto || !rutaWs) await esperar(150);
  }
  await esperar(300);

  return { child, wsUrl: `ws://127.0.0.1:${puerto}${rutaWs}` };
}

export class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.seq = 0;
    this.pendientes = new Map();
    alRecibir(socket, (texto) => {
      let mensaje;
      try {
        mensaje = JSON.parse(texto);
      } catch {
        return;
      }
      const resolver = this.pendientes.get(mensaje.id);
      if (resolver) {
        this.pendientes.delete(mensaje.id);
        resolver(mensaje);
      }
    });
  }

  static async conectar(wsUrl) {
    let ultimoError = null;
    for (let intento = 0; intento < 10; intento += 1) {
      let socket;
      try {
        socket = await crearSocket(wsUrl);
        await esperarSocket(socket);
        /* Tras abrir, ws puede emitir errores de red: se consume para no tumbar Node. */
        if (typeof socket.addEventListener !== 'function') socket.on('error', () => {});
        return new Cdp(socket);
      } catch (error) {
        ultimoError = error;
        try {
          socket?.close();
        } catch {
          /* ignorar */
        }
        await esperar(500);
      }
    }
    throw new Error(`No se pudo conectar a Chrome por CDP: ${ultimoError?.message || 'sin detalle'}`);
  }

  send(method, params = {}, sessionId) {
    const id = ++this.seq;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolver, rechazar) => {
      const temporizador = setTimeout(() => {
        this.pendientes.delete(id);
        rechazar(new Error(`CDP timeout: ${method}`));
      }, 60000);
      this.pendientes.set(id, (mensaje) => {
        clearTimeout(temporizador);
        if (mensaje.error) rechazar(new Error(`${method}: ${mensaje.error.message}`));
        else resolver(mensaje.result ?? {});
      });
      this.socket.send(JSON.stringify(payload));
    });
  }

  cerrar() {
    try {
      this.socket.close();
    } catch {
      /* ignorar */
    }
  }
}

async function crearSocket(url) {
  if (typeof globalThis.WebSocket === 'function') return new globalThis.WebSocket(url);
  const { default: WebSocketImpl } = await import('ws');
  return new WebSocketImpl(url);
}

function esperarSocket(socket) {
  return new Promise((resolver, rechazar) => {
    let abierto = false;
    const exito = () => {
      abierto = true;
      resolver();
    };
    const fallo = (evento) => {
      if (abierto) return;
      const detalle = evento?.message || evento?.error?.message || 'error de WebSocket';
      rechazar(new Error(detalle));
    };
    if (typeof socket.addEventListener === 'function') {
      socket.addEventListener('open', exito, { once: true });
      socket.addEventListener('error', fallo, { once: true });
    } else {
      socket.on('open', exito);
      socket.on('error', fallo);
    }
    setTimeout(() => fallo(new Error('timeout abriendo WebSocket')), 6000);
  });
}

function alRecibir(socket, callback) {
  if (typeof socket.addEventListener === 'function') {
    socket.addEventListener('message', (evento) => callback(String(evento.data)));
  } else {
    socket.on('message', (datos) => callback(String(datos)));
  }
}

export async function abrirPagina(cdp, { width = VIEWPORT.width, height = VIEWPORT.height, scale = SCALE } = {}) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const page = new Page(cdp, sessionId, targetId);
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: scale,
    mobile: false,
  });
  return page;
}

export class Page {
  constructor(cdp, sessionId, targetId) {
    this.cdp = cdp;
    this.sessionId = sessionId;
    this.targetId = targetId;
  }

  send(method, params = {}) {
    return this.cdp.send(method, params, this.sessionId);
  }

  esperar(ms) {
    return esperar(ms);
  }

  async ev(expression, { awaitPromise = true } = {}) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise,
      userGesture: true,
    });
    if (exceptionDetails) {
      throw new Error(`Error en página: ${exceptionDetails.text || exceptionDetails.exception?.description}`);
    }
    return result?.value;
  }

  async nav(url, { esperarMs = 900 } = {}) {
    await this.send('Page.navigate', { url });
    await this.esperarCarga();
    await esperar(esperarMs);
  }

  async esperarCarga({ timeout = 20000 } = {}) {
    const limite = Date.now() + timeout;
    while (Date.now() < limite) {
      try {
        const estado = await this.ev('document.readyState');
        if (estado === 'complete') return true;
      } catch {
        /* todavía navegando */
      }
      await esperar(120);
    }
    return false;
  }

  async esperarPor(expression, { timeout = 15000, intervalo = 150 } = {}) {
    const limite = Date.now() + timeout;
    while (Date.now() < limite) {
      try {
        if (await this.ev(expression)) return true;
      } catch {
        /* la página puede estar navegando */
      }
      await esperar(intervalo);
    }
    throw new Error(`No se cumplió: ${expression}`);
  }

  /** Inyecta CSS de apoyo para capturas (oculta el botón flotante y animaciones). */
  async prepararVista() {
    await this.ev(`
      (() => {
        if (document.getElementById('manual-css')) return 1;
        const estilo = document.createElement('style');
        estilo.id = 'manual-css';
        estilo.textContent = \`
          .botonFlotante, [class*="botonFlotante"], [class*="boton-flotante"] { display: none !important; }
          * { animation-duration: 0s !important; transition-duration: 0s !important; }
          html { scrollbar-width: none; }
          ::-webkit-scrollbar { width: 0 !important; height: 0 !important; }
        \`;
        document.head.appendChild(estilo);
        return 1;
      })()
    `);
  }

  /** Cierra avisos de SweetAlert y toasts que puedan tapar la vista. */
  async cerrarAvisos() {
    await this.ev(`
      (() => {
        document.querySelectorAll('.swal2-container').forEach((n) => n.remove());
        document.querySelectorAll('[class*="toast"]').forEach((n) => n.remove());
        return 1;
      })()
    `);
  }

  async clicTexto(texto, { selector = 'button, a, [role="button"], li, td, tr, span, div', exacto = false } = {}) {
    const resultado = await this.ev(`
      (() => {
        const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim().toLowerCase();
        const buscado = norm(${JSON.stringify(texto)});
        const nodos = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
        const visible = (n) => {
          const r = n.getBoundingClientRect();
          const st = getComputedStyle(n);
          return r.width > 2 && r.height > 2 && st.visibility !== 'hidden' &&
                 st.display !== 'none' && Number(st.opacity) > 0.05;
        };
        const candidatos = nodos
          .filter(visible)
          .map((n) => ({ n, t: norm(n.innerText || n.getAttribute('aria-label') || n.getAttribute('title') || '') }))
          .filter(({ t }) => ${exacto ? 't === buscado' : 't.includes(buscado)'});
        if (!candidatos.length) {
          return { ok: false, error: 'sin coincidencias', visibles: nodos.filter(visible).map((n) => norm(n.innerText || '').slice(0, 40)).slice(0, 15) };
        }
        candidatos.sort((a, b) => a.t.length - b.t.length);
        const elegido = candidatos[0].n;
        elegido.scrollIntoView({ block: 'center', inline: 'center' });
        elegido.click();
        return { ok: true, texto: candidatos[0].t.slice(0, 60), tag: elegido.tagName };
      })()
    `);
    if (!resultado?.ok) {
      throw new Error(`No se encontró "${texto}": ${JSON.stringify(resultado?.visibles)}`);
    }
    return resultado;
  }

  /** Escribe en un input/textarea disparando los eventos que espera React. */
  async escribir(selector, valor) {
    const ok = await this.ev(`
      (() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return false;
        const prototipo = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(prototipo, 'value').set;
        setter.call(el, ${JSON.stringify(String(valor))});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new Event('blur', { bubbles: true }));
        return true;
      })()
    `);
    if (!ok) throw new Error(`No existe el campo ${selector}`);
  }

  async seleccionar(selector, valor) {
    const ok = await this.ev(`
      (() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return false;
        el.value = ${JSON.stringify(String(valor))};
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      })()
    `);
    if (!ok) throw new Error(`No existe el select ${selector}`);
  }

  async texto(selector = 'body') {
    return this.ev(`
      (() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        return el ? el.innerText.replace(/\\s+/g, ' ').trim() : '';
      })()
    `);
  }

  /**
   * Captura la vista (por defecto la ventana completa) o un elemento concreto.
   * Guarda PNG; el tamaño final depende del deviceScaleFactor configurado.
   */
  async capturar(destino, { selector, padding = 12, fullPage = false } = {}) {
    let clip;
    if (selector) {
      const caja = await this.ev(`
        (() => {
          const el = document.querySelector(${JSON.stringify(selector)});
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
        })()
      `);
      if (!caja) throw new Error(`No existe el elemento ${selector} para recortar`);
      clip = {
        x: Math.max(0, caja.x - padding),
        y: Math.max(0, caja.y - padding),
        width: Math.min(caja.width + padding * 2, VIEWPORT.width),
        height: Math.min(caja.height + padding * 2, VIEWPORT.height),
        scale: 1,
      };
    }

    if (fullPage) {
      const { cssContentSize } = await this.send('Page.getLayoutMetrics');
      clip = { x: 0, y: 0, width: cssContentSize.width, height: cssContentSize.height, scale: 1 };
    }

    const { data } = await this.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: Boolean(clip),
      ...(clip ? { clip } : {}),
    });
    writeFileSync(destino, Buffer.from(data, 'base64'));
    return destino;
  }

  async recargar() {
    await this.send('Page.reload', { ignoreCache: false });
    await this.esperarCarga();
    await esperar(700);
  }
}

// ---------------------------------------------------------------------------
// Sesión de la aplicación
// ---------------------------------------------------------------------------

export async function loginApi(usuario, password, { api = API_MANUAL } = {}) {
  const respuesta = await fetch(`${api}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usuario, password }),
  });
  if (!respuesta.ok) {
    throw new Error(`Login ${usuario} falló: HTTP ${respuesta.status}`);
  }
  const datos = await respuesta.json();
  if (!datos?.user) throw new Error(`Login ${usuario} sin usuario en la respuesta`);
  return datos.user;
}

/** Deja la sesión guardada y navega a la ruta indicada dentro de la app.
 *  Con `esperarShell: false` no exige Sidebar (útil para la puerta de recepción,
 *  que se muestra antes de montar el shell). */
export async function abrirApp(
  page,
  usuario,
  ruta = '/',
  { web = WEB_MANUAL, usuarioClave, esperarShell = true } = {},
) {
  await page.nav(`${web}/`);
  await page.ev(
    `localStorage.setItem('userAuth', ${JSON.stringify(JSON.stringify(usuario))}); localStorage.setItem('sidebarCollapsed', 'false'); 1`,
  );
  await page.nav(`${web}${ruta}`, { esperarMs: 1400 });
  await page.prepararVista();
  await page.cerrarAvisos();
  if (esperarShell) {
    await page.esperarPor(`!!document.querySelector('.Sidebar')`, { timeout: 20000 });
  }
  if (usuarioClave) {
    await page.esperarPor(
      `!!(document.querySelector('.content') || document.querySelector('.Container'))`,
      { timeout: 20000 },
    );
  }
}

export function guardarPids(datos) {
  asegurarDirs();
  writeFileSync(path.join(TMP_DIR, 'pids.json'), JSON.stringify(datos, null, 2));
}

export function leerPids() {
  const archivo = path.join(TMP_DIR, 'pids.json');
  if (!existsSync(archivo)) return null;
  try {
    return JSON.parse(readFileSync(archivo, 'utf8'));
  } catch {
    return null;
  }
}
