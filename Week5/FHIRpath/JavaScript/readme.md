# JavaScript: principales FHIRPath y lógica auxiliar

## Cómo ejecutar los scripts principales

Abre una terminal en `Week5/FHIRpath/JavaScript`. Desde la raíz del repositorio puedes entrar con `cd Week5/FHIRpath/JavaScript`. Si falta `node_modules/`, sigue primero las instrucciones de [Ambiente](#ambiente). Los principales importan `logica.js` automáticamente.

### Crear el Patient y abrir el visor sin conexión

```sh
node 01-crear-patient/crear_patient_fhirpath.js --dry-run
node 02-leer-patient/leer_patient_fhirpath.js --input salidas/patient-generado.json
open salidas/patient.html
```

1. El creador evalúa `%factory` y guarda el recurso en `salidas/patient-generado.json`. Con `--dry-run` todo ocurre en tu equipo.
2. El lector usa `--input` para consultar ese archivo con FHIRPath y generar `salidas/patient.html`.
3. En macOS, `open` abre el visor con las expresiones y sus resultados. También puedes abrir el archivo con doble clic.

Con npm, los dos primeros comandos equivalen a `npm run crear -- --dry-run` y `npm run leer -- --input salidas/patient-generado.json`.

### Crear y leer en el servidor de pruebas

**Cada ejecución del primer comando crea un nuevo Patient ficticio en el servidor.** El segundo recupera el recurso con el ID guardado en `salidas/ultimo-patient.json`. Una ejecución local con `--dry-run` conserva el último ID remoto.

```sh
node 01-crear-patient/crear_patient_fhirpath.js
node 02-leer-patient/leer_patient_fhirpath.js
open salidas/patient.html
```

Con npm puedes ejecutar `npm run crear` y después `npm run leer`. Para ver un Patient existente, usa solo el lector y sustituye `ID_DEL_PATIENT` por su ID.

```sh
node 02-leer-patient/leer_patient_fhirpath.js --id ID_DEL_PATIENT
open salidas/patient.html
```

## Organización

| Función | Archivo principal que se ejecuta | Lógica adicional |
|---|---|---|
| Crear Patient | [01-crear-patient/crear_patient_fhirpath.js](01-crear-patient/crear_patient_fhirpath.js) | [01-crear-patient/logica.js](01-crear-patient/logica.js) |
| Leer y generar HTML | [02-leer-patient/leer_patient_fhirpath.js](02-leer-patient/leer_patient_fhirpath.js) | [02-leer-patient/logica.js](02-leer-patient/logica.js) |

Abrir los archivos principales para explicar o modificar FHIRPath. Contienen las expresiones y sus etiquetas, más el enlace mínimo necesario para ejecutarlas:

```js
import { ejecutar } from './logica.js';
await ejecutar({ /* expresiones declaradas aquí */ });
```

Los auxiliares se importan automáticamente y gestionan argumentos, motor FHIRPath, HTTP, serialización, archivos, HTML y errores. No se ejecutan directamente. Las funciones comunes siguen en `compartido/utilidades.mjs`.

## Ambiente

Probado con Node.js `22.11.0` y npm `11.5.1`; requiere Node.js >=20. Se utilizan `fhirpath 6.0.0` y `fhir-kit-client 2.0.3`. Ambos ejemplos comparten `node_modules/`; `package-lock.json` fija dependencias. `package.json` declara `"type": "module"` para que los principales `.js` sean módulos ESM con `import` y `await`.

Desde `Week5/FHIRpath/JavaScript`, si hace falta reconstruir el ambiente:

```sh
npm ci --ignore-scripts
```

La entrega local ya tiene las librerías instaladas. El paquete publicado de `fhirpath` incluye su módulo ESM.

## 1. Crear un Patient

Editar `01-crear-patient/crear_patient_fhirpath.js`. El parámetro `fabrica` contiene la expresión completa con `%factory.create(Patient)`, `%factory.withProperty`, primitivas y constructores de tipos. `comprobaciones` contiene expresiones que deben devolver `[true]`. `consultas` contiene expresiones para leer y procesar el recurso. Las tres secciones están en el principal.

Una expresión de construcción puede ser:

```fhirpath
%factory.withProperty(
  %factory.create(Patient),
  'name',
  %factory.HumanName('Paciente de Prueba', 'Ana' | 'María', {}, {}, {}, 'official')
)
```

El ejemplo completo añade los campos requeridos por sus comprobaciones. `%demoKey` se suministra como variable de contexto desde el auxiliar.

`logica.js` evalúa `fabrica` con `fhirpath.evaluate`. El adaptador serializa el nodo construido. Las comprobaciones y consultas se evalúan sobre el Patient local y, tras el POST, sobre el Patient recuperado mediante GET. Sus resultados quedan en `salidas/resultados-creacion-fhirpath.json`.

## 2. Leer un Patient y generar HTML

Editar las cadenas de `consultas` en `02-leer-patient/leer_patient_fhirpath.js`:

```js
import { ejecutar } from './logica.js';

await ejecutar({
  consultas: {
    'Correo electrónico': "Patient.telecom.where(system = 'email').value",
    'Cantidad de nombres': 'Patient.name.count()'
  }
});
```

Para seleccionar el ID con npm, usa `npm run leer -- --id ID_DEL_PATIENT`.

El auxiliar evalúa las consultas y entrega sus colecciones al renderizador. Las etiquetas identifican las tarjetas y la tabla de resultados. Los datos ausentes se muestran como «Sin dato»; `false` se conserva como resultado.

## Opciones, edición y salidas

Editar las expresiones en el principal y repetir el comando es suficiente. No se usan archivos `.fhirpath`, marcadores ni `--expressions`.

Ambos principales admiten `--base-url URL`, `--out DIR` y `--help`. El creador añade `--demo-key TEXTO` y `--dry-run`; el lector, `--id ID` o `--input ARCHIVO`. No combinar `--input` con `--id` o `--base-url`. Para separar una práctica:

```sh
npm run crear -- --dry-run --out salidas/ejercicio
npm run leer -- --input salidas/ejercicio/patient-generado.json --out salidas/ejercicio
```

La URL base se configura con `--base-url` o `FHIR_BASE_URL`; por defecto es `http://fhirserver.hl7fundamentals.org/fhir`. El lector reutiliza la URL del último Patient salvo configuración explícita. Se normaliza el sufijo `/Patient/`. Las peticiones tienen timeout de 30 segundos y exigen servidor R4 `4.0.1`.

Las salidas son `patient-generado.json`, `resultados-creacion-fhirpath.json`, `respuesta-creacion.json`, `ultimo-patient.json`, `patient-servidor.json`, `patient-leido.json`, `resultados-fhirpath.json` y `patient.html`.

Cada POST crea un nuevo paciente ficticio. No se reintenta automáticamente. Si falla el GET tras crear, usar el ID guardado; si la respuesta no contiene ID, revisarla antes de repetir. Los errores terminan con código distinto de cero.

El [README general](../readme.md) explica las limitaciones del adaptador de serialización y cómo ejecutar las pruebas. Las comprobaciones son didácticas, no una validación completa de perfiles. Usar datos ficticios en este servidor público. Véanse también [verificación](../verificacion.md) y [evaluación](../evaluacion-librerias.md).
