import { lanzarChrome, Cdp, abrirPagina, esperar, matarProceso } from './lib.mjs';

const url = process.env.CAPTURA_URL || 'http://127.0.0.1:5180/';
const out = process.argv[2] || 'C:/Users/David Bustos/AppData/Local/Temp/opencode/nueva-portada.png';
const formOut = process.argv[3] || '';

const { child, wsUrl } = await lanzarChrome();
const cdp = await Cdp.conectar(wsUrl);
try {
  const page = await abrirPagina(cdp);
  await page.nav(url, { esperarMs: 1800 });
  await page.esperarPor(`!!document.querySelector('.welcome-section')`, { timeout: 30000 });
  await page.prepararVista();
  await page.cerrarAvisos();
  await esperar(600);
  await page.capturar(out);
  console.log('portada ->', out);

  if (formOut) {
    await page.clicTexto('LOGIN', { exacto: true });
    await esperar(900);
    await page.capturar(formOut);
    console.log('formulario ->', formOut);
  }
} finally {
  cdp.cerrar();
  matarProceso(child.pid);
}
