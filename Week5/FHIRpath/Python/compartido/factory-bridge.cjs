'use strict';
// Puente de datos JSON por stdin/stdout. Python conserva HTTP, validación y lectura.
const fs = require('node:fs');
const fhirpath = require('fhirpath');
const model = require('fhirpath/fhir-context/r4');
const serializarPatient = require('../../recursos/factory-json.cjs');
try {
  // La expresión se declara en crear_patient_fhirpath.py y llega por stdin con sus variables.
  const { expression, variables } = JSON.parse(fs.readFileSync(0, 'utf8'));
  const nodes = fhirpath.evaluate({}, expression, variables, model,
    { resolveInternalTypes: false });
  process.stdout.write(JSON.stringify(serializarPatient(fhirpath, model, nodes)));
} catch (error) {
  console.error(`Type Factory: ${error.message}`);
  process.exitCode = 1;
}
