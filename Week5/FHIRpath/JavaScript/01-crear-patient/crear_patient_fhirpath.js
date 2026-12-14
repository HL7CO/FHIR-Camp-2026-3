import { ejecutar } from './logica.js';

// Expresiones del ejemplo; la lógica de ejecución está en logica.js.
await ejecutar({
  // FHIRPath Type Factory: construir Patient. %demoKey es una variable.
  fabrica: `
%factory.withProperty(
  %factory.withProperty(
    %factory.withProperty(
      %factory.withProperty(
        %factory.withProperty(
          %factory.withProperty(
            %factory.withProperty(
              %factory.create(Patient),
              'active', %factory.boolean(true)
            ),
            'identifier', %factory.Identifier('https://example.org/fhir-camp/patients', %demoKey, 'usual')
          ),
          'name', %factory.HumanName('Paciente de Prueba', 'Ana' | 'María', {}, {}, 'Ana María Paciente de Prueba', 'official')
        ),
        'gender', %factory.code('female')
      ),
      'birthDate', %factory.date('1990-05-12')
    ),
    'telecom', %factory.ContactPoint('email', 'patient@example.invalid', 'home')
  ),
  'address', %factory.Address('Calle ficticia 123', 'Bogotá', 'Bogotá D.C.', '000000', 'CO', 'home', 'both')
)
`,

  // FHIRPath: comprobar el recurso antes del POST y después del GET.
  comprobaciones: {
    "Nombre obligatorio": "Patient.name.exists()",
    "Identificador obligatorio": "Patient.identifier.exists()",
    "Género de la demostración": "Patient.gender = 'female'",
    "Fecha de nacimiento": "Patient.birthDate.exists()",
    "Correo electrónico": "Patient.telecom.where(system = 'email').value.exists()",
    "Identificador de esta ejecución": "Patient.identifier.where(system = 'https://example.org/fhir-camp/patients').value = %demoKey"
  },

  // FHIRPath: leer y procesar los datos del Patient.
  consultas: {
    "Nombres de pila": "Patient.name.where(use = 'official').given",
    "Identificadores": "Patient.identifier.value"
  }
});
