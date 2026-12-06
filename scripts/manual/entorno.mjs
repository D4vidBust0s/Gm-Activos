/**
 * Entorno aislado para capturar los estados que el manual necesita.
 *
 * Nunca toca la base real:
 *   1. Copia GestionManagerCitytv a GestionManagerCitytv_manual con mongodump.
 *   2. Levanta una API espejo en :3001 apuntando a la copia.
 *   3. Levanta un Vite espejo en :5175 con .env.manual.
 *   4. Siembra sólo en la copia (usuario almacen2, PIN de ejemplo).
 *
 * Uso:
 *   node scripts/manual/entorno.mjs preparar
 *   node scripts/manual/entorno.mjs limpiar
 *   node scripts/manual/entorno.mjs estado
 */

import { spawn } from 'node:child_process';
import { existsSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  API_MANUAL,
  DB_MANUAL,
  DB_NAME,
  DB_URI,
  GM_RESTAPI,
  MONGODUMP,
  MONGORESTORE,
  ROOT,
  TMP_DIR,
  WEB_MANUAL,
  asegurarDirs,
  esperar,
  esperarHttp,
  guardarPids,
  leerPids,
  matarProceso,
  mongosh,
  mongoshJson,
  run,
} from './lib.mjs';

const ARCHIVO_DUMP = path.join(TMP_DIR, 'db-snapshot.archive');
const LOG_API = path.join(TMP_DIR, 'api-3001.log');
const LOG_VITE = path.join(TMP_DIR, 'vite-5175.log');

function puertoOcupado(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function huella(dbName = DB_NAME) {
  const script = `
    const nombres = db.getCollectionNames().sort();
    const conteos = {};
    for (const nombre of nombres) conteos[nombre] = db.getCollection(nombre).countDocuments();
    const estados = db.equipmentcustodies.aggregate([{ $group: { _id: '$estado', n: { $sum: 1 } } }]).toArray();
    const custodia = db.equipment.countDocuments({ custodiaActivaId: { $ne: null } });
    print(JSON.stringify({ conteos, estados, custodia }));
  `;
  return mongoshJson(dbName, script);
}

export function escribirEnvManual() {
  const contenido = [
    '# Generado por scripts/manual/entorno.mjs para las capturas del manual.',
    'VITE_API_URL=http://localhost:3001/api',
    'VITE_REALTIME_URL=http://localhost:3001',
    '',
  ].join('\n');
  writeFileSync(path.join(ROOT, '.env.manual'), contenido);
}

function abrirLog(archivo) {
  return openSync(archivo, 'a');
}

async function arrancarApi() {
  const salida = abrirLog(LOG_API);
  const proceso = spawn(
    process.execPath,
    [path.join(GM_RESTAPI, 'node_modules', '@babel', 'node', 'bin', 'babel-node.js'), 'src/index.js'],
    {
      cwd: GM_RESTAPI,
      env: {
        ...process.env,
        PORT: '3001',
        MONGODB_URI: `${DB_URI}/${DB_MANUAL}`,
      },
      stdio: ['ignore', salida, salida],
      detached: true,
    },
  );
  proceso.unref();
  await esperarHttp(`${API_MANUAL.replace('/api', '')}/`, { timeout: 90000 });
  return proceso;
}

async function arrancarVite() {
  const salida = abrirLog(LOG_VITE);
  const proceso = spawn(
    process.execPath,
    [
      path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'),
      '--mode',
      'manual',
      '--port',
      '5175',
      '--strictPort',
      '--host',
      '127.0.0.1',
    ],
    {
      cwd: ROOT,
      env: { ...process.env },
      stdio: ['ignore', salida, salida],
      detached: true,
    },
  );
  proceso.unref();
  await esperarHttp(`${WEB_MANUAL}/`, { timeout: 90000 });
  return proceso;
}

export async function preparar() {
  asegurarDirs();

  const pidsPrevios = leerPids();
  if (pidsPrevios?.api && pidsPrevios?.vite && puertoOcupado(pidsPrevios.api) && puertoOcupado(pidsPrevios.vite)) {
    console.log('El entorno ya estaba preparado; se reutiliza.');
    return pidsPrevios;
  }

  console.log('1/5 Huella de la base real…');
  const antes = huella();
  writeFileSync(path.join(TMP_DIR, 'huella-antes.json'), JSON.stringify(antes, null, 2));

  console.log('2/5 Copiando la base a ' + DB_MANUAL + '…');
  run(MONGODUMP, [
    `--uri=${DB_URI}/${DB_NAME}`,
    `--archive=${ARCHIVO_DUMP}`,
    '--gzip',
    '--quiet',
  ]);
  run(MONGORESTORE, [
    `--uri=${DB_URI}`,
    `--archive=${ARCHIVO_DUMP}`,
    '--gzip',
    '--drop',
    `--nsFrom=${DB_NAME}.*`,
    `--nsTo=${DB_MANUAL}.*`,
    '--quiet',
  ]);

  escribirEnvManual();

  console.log('3/5 Levantando API espejo en :3001…');
  const api = await arrancarApi();

  console.log('4/5 Levantando Vite espejo en :5175…');
  const vite = await arrancarVite();

  console.log('5/5 Sembrando datos de la copia…');
  sembrar();

  const pids = { api: api.pid, vite: vite.pid, preparadoEn: new Date().toISOString() };
  guardarPids(pids);
  console.log('Entorno listo.');
  return pids;
}

export function sembrar() {
  const script = `
    const almacen = db.users.findOne({ usuario: 'almacen' });
    if (almacen && !db.users.findOne({ usuario: 'almacen2' })) {
      const copia = { ...almacen };
      delete copia._id;
      copia.usuario = 'almacen2';
      copia.nombres = 'Nicolas';
      copia.apellidos = 'Cortes';
      copia.createdAt = new Date();
      copia.updatedAt = new Date();
      db.users.insertOne(copia);
    }
    db.payrolls.updateOne(
      { nombres: /erik/i, apellidos: /sierra/i },
      { $set: { pin: '2468', cc: '1020304050' } },
    );
    print(JSON.stringify({ ok: true }));
  `;
  mongosh(DB_MANUAL, script);
}

export async function limpiar() {
  const pids = leerPids();
  if (pids?.api) matarProceso(pids.api);
  if (pids?.vite) matarProceso(pids.vite);
  await esperar(800);

  try {
    mongosh(DB_MANUAL, 'db.dropDatabase(); print(JSON.stringify({ ok: true }))');
  } catch (error) {
    console.log('No se pudo eliminar la copia:', error.message);
  }

  if (existsSync(ARCHIVO_DUMP)) rmSync(ARCHIVO_DUMP, { force: true });
  if (existsSync(path.join(TMP_DIR, 'pids.json'))) {
    rmSync(path.join(TMP_DIR, 'pids.json'), { force: true });
  }
  console.log('Entorno limpio.');
}

function estado() {
  const rutaAntes = path.join(TMP_DIR, 'huella-antes.json');
  const antes = existsSync(rutaAntes) ? JSON.parse(readFileSync(rutaAntes, 'utf8')) : null;
  console.log(
    JSON.stringify(
      {
        pids: leerPids(),
        huellaAntes: antes,
        huellaAhora: huella(),
      },
      null,
      2,
    ),
  );
}

const comando = process.argv[2];
if (comando === 'preparar') {
  preparar()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Error preparando el entorno:', error);
      process.exit(1);
    });
} else if (comando === 'limpiar') {
  limpiar()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Error limpiando el entorno:', error);
      process.exit(1);
    });
} else if (comando === 'estado') {
  estado();
} else {
  console.log('Uso: node scripts/manual/entorno.mjs [preparar|limpiar|estado]');
}
