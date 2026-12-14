// Lógica auxiliar de leer_patient_fhirpath.js; se invoca desde el principal.
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import fhirpath from 'fhirpath';
import model from 'fhirpath/fhir-context/r4';
import { ROOT, DEFAULT_BASE, normalizeBase, clientFor, checkServer, requestOptions,
  validId, readJSON, writeJSON, render, reportError, requirePatient, prepareProgram } from '../compartido/utilidades.mjs';

async function main(programa) {
  const { values } = parseArgs({ options: {
    id: { type: 'string' }, input: { type: 'string' }, 'base-url': { type: 'string' },
    out: { type: 'string', default: path.join(ROOT, 'salidas') }, help: { type: 'boolean', default: false }
  }});
  if (values.help) {
    console.log('node 02-leer-patient/leer_patient_fhirpath.js [--id ID] [--base-url URL] [--input patient.json] [--out DIR]');
    return;
  }
  if (values.input && (values.id || values['base-url'])) throw new Error('--input no se combina con --id ni --base-url.');
  const blocks = prepareProgram(programa, 'read');
  const out = path.resolve(values.out);
  let patient, source, mode;
  if (values.input) {
    patient = await readJSON(path.resolve(values.input));
    source = `Archivo local: ${path.basename(values.input)}`;
    mode = 'Modo local: sin consulta al servidor';
  } else {
    const last = values.id ? {} : await readJSON(path.join(out, 'ultimo-patient.json')).catch(() => ({}));
    const id = validId(values.id ?? last.id);
    const base = normalizeBase(values['base-url'] || process.env.FHIR_BASE_URL || last.baseUrl || DEFAULT_BASE);
    const client = clientFor(base);
    await checkServer(client, ['read']);
    patient = await client.read({ resourceType: 'Patient', id, options: requestOptions() });
    source = `${base}/Patient/${id}`;
    mode = 'Lectura del servidor mediante el cliente FHIR';
  }
  requirePatient(patient);
  const rows = blocks.map(({ label, expression }) => ({
    label, expression,
    result: fhirpath.evaluate(structuredClone(patient), expression, {}, model)
  }));
  const { html } = await render(patient, source, mode, rows);
  await writeJSON(path.join(out, 'patient-leido.json'), patient);
  await writeJSON(path.join(out, 'resultados-fhirpath.json'), rows);
  const file = path.join(out, 'patient.html');
  await fs.writeFile(file, html, 'utf8');
  console.log(`Interfaz HTML: ${file}`);
}
export async function ejecutar(programa) {
  try {
    await main(programa);
  } catch (error) {
    reportError(error);
  }
}
