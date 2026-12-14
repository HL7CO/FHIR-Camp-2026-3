'use strict';

/**
 * Adaptación de serialización para fhirpath 6.0.0, NO una fábrica alternativa.
 * La expresión crea todos los valores. El motor devuelve un ResourceNode,
 * pero resolveInternalTypes no añade resourceType ni convierte propiedades
 * repetibles asignadas por withProperty en arreglos JSON.
 * Este adaptador se limita al Patient del ejemplo y sus elementos raíz.
 */
module.exports = function serializarPatient(fhirpath, model, nodes) {
  if (nodes.length !== 1 || nodes[0].getTypeInfo().name !== 'Patient') {
    throw new Error('La fábrica debe devolver exactamente un FHIR.Patient.');
  }
  const type = nodes[0].getTypeInfo().name;
  const [data] = fhirpath.resolveInternalTypes(nodes);
  const resource = { resourceType: type, ...data };
  for (const key of Object.keys(data)) {
    if (model.path2Repeating[`${type}.${key}`] && !Array.isArray(data[key])) {
      resource[key] = [data[key]];
    }
  }
  return JSON.parse(JSON.stringify(resource));
};
