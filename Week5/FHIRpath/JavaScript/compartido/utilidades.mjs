import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'fhir-kit-client';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const RESOURCES = path.resolve(ROOT, '../recursos');
export const DEFAULT_BASE = 'http://fhirserver.hl7fundamentals.org/fhir';
export const requestOptions = () => ({ signal: AbortSignal.timeout(30000) });

// Convierte las declaraciones del principal en entradas para el motor.
export function prepareProgram(programa, mode) {
  const allowed = mode === 'create'
    ? ['fabrica', 'comprobaciones', 'consultas'] : ['consultas'];
  if (!programa || typeof programa !== 'object' || Array.isArray(programa)
      || Object.keys(programa).some(key => !allowed.includes(key))) {
    throw new Error('Declaración de expresiones inválida.');
  }
  const blocks = [];
  function expression(value) {
    if (typeof value !== 'string' || !value.trim()) {
      throw new Error('Cada expresión FHIRPath debe ser un texto no vacío.');
    }
    return value;
  }
  if (mode === 'create') {
    blocks.push({ kind: 'factory', label: '', expression: expression(programa.fabrica) });
  }
  for (const [name, kind] of [['comprobaciones', 'check'], ['consultas', 'query']]) {
    const group = programa[name] ?? {};
    if (typeof group !== 'object' || Array.isArray(group) || group === null) {
      throw new Error(`${name} debe relacionar etiquetas con expresiones.`);
    }
    for (const [label, value] of Object.entries(group)) {
      if (!label.trim()) throw new Error('Cada expresión necesita una etiqueta no vacía.');
      blocks.push({ kind, label, expression: expression(value) });
    }
  }
  if (mode === 'create' && !blocks.some(block => block.kind === 'check')) {
    throw new Error('La creación requiere al menos una comprobación FHIRPath.');
  }
  if (mode === 'read' && !blocks.length) {
    throw new Error('La lectura requiere al menos una consulta FHIRPath.');
  }
  return blocks;
}

export function normalizeBase(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.search || url.hash || url.username || url.password) {
    throw new Error('La URL base debe ser HTTP(S), sin credenciales, consulta ni fragmento.');
  }
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/Patient$/, '');
  return url.toString().replace(/\/+$/, '');
}
export function clientFor(base) {
  return new Client({ baseUrl: base, customHeaders: { Prefer: 'return=representation' } });
}
export async function checkServer(client, interactions) {
  const capability = await client.capabilityStatement(requestOptions());
  if (capability.resourceType !== 'CapabilityStatement' || capability.fhirVersion !== '4.0.1') {
    throw new Error(`Se requiere FHIR R4 4.0.1; el servidor anuncia ${capability.fhirVersion ?? 'una versión desconocida'}.`);
  }
  const patient = capability.rest?.filter(x => x.mode === 'server')
    .flatMap(x => x.resource ?? []).find(x => x.type === 'Patient');
  for (const interaction of interactions) {
    if (!patient?.interaction?.some(x => x.code === interaction)) {
      throw new Error(`El servidor no anuncia Patient/${interaction}.`);
    }
  }
  return capability;
}
export function requirePatient(resource) {
  if (resource?.resourceType !== 'Patient') throw new Error('La respuesta no es un recurso Patient.');
}
export function validId(id) {
  if (!/^[A-Za-z0-9.-]{1,64}$/.test(id ?? '')) throw new Error('ID FHIR ausente o inválido. Usa --id o ejecuta primero el creador.');
  return id;
}
export async function writeJSON(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}
export async function readJSON(file) { return JSON.parse(await fs.readFile(file, 'utf8')); }
export function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
export async function render(resource, source, mode, rows) {
  requirePatient(resource);
  const cards = rows.map(q => `<article><h2>${escapeHTML(q.label)}</h2><p>${escapeHTML(q.result.length ? q.result.join(' · ') : 'Sin dato')}</p></article>`).join('\n');
  const table = rows.map(q => `<tr><td>${escapeHTML(q.label)}</td><td><code>${escapeHTML(q.expression)}</code></td><td><code>${escapeHTML(JSON.stringify(q.result))}</code></td></tr>`).join('\n');
  const replacements = {
    SOURCE: escapeHTML(source), ENGINE: 'JavaScript · fhirpath.js 6.0.0',
    CARDS: cards, ROWS: table, JSON: escapeHTML(JSON.stringify(resource, null, 2)),
    GENERATED: escapeHTML(new Date().toISOString()), MODE: escapeHTML(mode)
  };
  const template = await fs.readFile(path.join(RESOURCES, 'patient.html'), 'utf8');
  return { html: template.replace(/\{\{([A-Z]+)\}\}/g, (_, key) => replacements[key]), rows };
}
export function reportError(error) {
  console.error(`Error: ${error.message}`);
  const outcome = error.response?.data;
  if (outcome?.resourceType === 'OperationOutcome') {
    for (const issue of outcome.issue ?? []) console.error(`${issue.severity}: ${issue.diagnostics ?? issue.details?.text ?? issue.code}`);
  }
  process.exitCode = 1;
}
