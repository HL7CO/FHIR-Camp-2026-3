// Lógica auxiliar de crear_patient_fhirpath.js; se invoca desde el principal.
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import fhirpath from 'fhirpath';
import model from 'fhirpath/fhir-context/r4';
import serializarPatient from '../../recursos/factory-json.cjs';
import { ROOT, DEFAULT_BASE, normalizeBase, requirePatient, prepareProgram,
  clientFor, checkServer, requestOptions, validId, writeJSON, reportError } from '../compartido/utilidades.mjs';

function procesar(patient, blocks, variables) {
  requirePatient(patient);
  return blocks.filter(block => block.kind !== 'factory').map(block => {
    const result = fhirpath.evaluate(structuredClone(patient), block.expression, variables, model);
    if (block.kind === 'check' && JSON.stringify(result) !== '[true]') {
      throw new Error(`No se cumple «${block.label}»: ${block.expression}`);
    }
    return { kind: block.kind, label: block.label, expression: block.expression, result };
  });
}

async function main(programa) {
  const { values } = parseArgs({ options: {
    'base-url': { type: 'string', default: process.env.FHIR_BASE_URL || DEFAULT_BASE },
    out: { type: 'string', default: path.join(ROOT, 'salidas') },
    'demo-key': { type: 'string', default: `js-${randomUUID()}` },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', default: false }
  }});
  if (values.help) {
    console.log('node 01-crear-patient/crear_patient_fhirpath.js [--dry-run] [--base-url URL] [--out DIR] [--demo-key TEXTO]');
    return;
  }
  const blocks = prepareProgram(programa, 'create');
  const factory = blocks.find(block => block.kind === 'factory');
  const variables = { demoKey: values['demo-key'] };
  const nodes = fhirpath.evaluate({}, factory.expression, variables, model, { resolveInternalTypes: false });
  const patient = serializarPatient(fhirpath, model, nodes);
  const local = procesar(patient, blocks, variables);
  const out = path.resolve(values.out);
  await writeJSON(path.join(out, 'patient-generado.json'), patient);
  await writeJSON(path.join(out, 'resultados-creacion-fhirpath.json'), { local });
  console.log(JSON.stringify({ fase: 'local', resultadosFHIRPath: local }, null, 2));
  if (values['dry-run']) {
    console.log(`Simulación local: ${out}/patient-generado.json. No se envió al servidor.`);
    return;
  }
  const base = normalizeBase(values['base-url']);
  const client = clientFor(base);
  await checkServer(client, ['create', 'read']);
  const created = await client.create({ resourceType: 'Patient', body: patient, options: requestOptions() });
  await writeJSON(path.join(out, 'respuesta-creacion.json'), created);
  let id;
  try { id = validId(created?.id); } catch {
    throw new Error('El POST terminó sin un Patient con ID. Revisa respuesta-creacion.json y el servidor antes de repetirlo: podría haberse creado.');
  }
  await writeJSON(path.join(out, 'ultimo-patient.json'), { id, baseUrl: base, demoKey: values['demo-key'] });
  const readBack = await client.read({ resourceType: 'Patient', id, options: requestOptions() });
  const servidor = procesar(readBack, blocks, variables);
  await writeJSON(path.join(out, 'patient-servidor.json'), readBack);
  await writeJSON(path.join(out, 'resultados-creacion-fhirpath.json'), { local, servidor });
  console.log(`Creado y releído con FHIRPath: ${base}/Patient/${id}`);
}
export async function ejecutar(programa) {
  try {
    await main(programa);
  } catch (error) {
    reportError(error);
  }
}
