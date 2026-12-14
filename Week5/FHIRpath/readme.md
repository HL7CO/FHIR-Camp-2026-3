# FHIRPath y FHIRPath Type Factory — Semana 5

## Cómo ejecutar los scripts principales

Abre la terminal en `Week5/FHIRpath`. Si estás en la raíz del repositorio, ejecuta `cd Week5/FHIRpath` una vez. Los comandos de esta guía parten de esa carpeta. Si descomprimiste el ZIP, entra en `FHIRpath` y sigue primero la instalación de [JavaScript](JavaScript/readme.md#ambiente) o [Python](Python/readme.md#librerías-y-ambiente).

### Probar localmente con JavaScript

```sh
node JavaScript/01-crear-patient/crear_patient_fhirpath.js --dry-run
node JavaScript/02-leer-patient/leer_patient_fhirpath.js --input JavaScript/salidas/patient-generado.json
open JavaScript/salidas/patient.html
```

### Probar localmente con Python

El creador usa Node.js para evaluar `%factory`. El comando usa directamente el Python del entorno virtual.

```sh
Python/.venv/bin/python Python/01-crear-patient/crear_patient_fhirpath.py --dry-run
Python/.venv/bin/python Python/02-leer-patient/leer_patient_fhirpath.py --input Python/salidas/patient-generado.json
open Python/salidas/patient.html
```

En ambos ejemplos, el primer comando construye el `Patient` con FHIRPath Type Factory y `--dry-run` lo guarda localmente. El segundo usa `--input` para leer ese JSON, evaluar las consultas FHIRPath y generar el visor. El tercero abre el HTML en macOS. También puedes abrir `patient.html` con doble clic.

### Crear y leer en el servidor de pruebas

Elige un lenguaje. **Cada ejecución del creador sin `--dry-run` envía un nuevo Patient ficticio** a `http://fhirserver.hl7fundamentals.org/fhir/Patient`. El lector sin argumentos usa el ID guardado por el último envío de ese lenguaje. La simulación local deja intacto ese ID.

**JavaScript**

```sh
node JavaScript/01-crear-patient/crear_patient_fhirpath.js
node JavaScript/02-leer-patient/leer_patient_fhirpath.js
open JavaScript/salidas/patient.html
```

**Python**

```sh
Python/.venv/bin/python Python/01-crear-patient/crear_patient_fhirpath.py
Python/.venv/bin/python Python/02-leer-patient/leer_patient_fhirpath.py
open Python/salidas/patient.html
```

Para consultar un recurso existente, ejecuta solo el lector y agrega `--id ID_DEL_PATIENT`. Sustituye `ID_DEL_PATIENT` por el ID asignado por el servidor.

## Archivos principales y dependencias

| Ejemplo | Principal ejecutable: expresiones | Archivo auxiliar: lógica |
|---|---|---|
| JavaScript: creación | [crear_patient_fhirpath.js](JavaScript/01-crear-patient/crear_patient_fhirpath.js) | [logica.js](JavaScript/01-crear-patient/logica.js) |
| JavaScript: lectura | [leer_patient_fhirpath.js](JavaScript/02-leer-patient/leer_patient_fhirpath.js) | [logica.js](JavaScript/02-leer-patient/logica.js) |
| Python: creación | [crear_patient_fhirpath.py](Python/01-crear-patient/crear_patient_fhirpath.py) | [logica.py](Python/01-crear-patient/logica.py) |
| Python: lectura | [leer_patient_fhirpath.py](Python/02-leer-patient/leer_patient_fhirpath.py) | [logica.py](Python/02-leer-patient/logica.py) |

Los principales concentran las expresiones y sus etiquetas. Para ser ejecutables incluyen el enlace mínimo al auxiliar: una importación y una llamada a `ejecutar(...)`. La lógica de argumentos, evaluación, HTTP, serialización, archivos, HTML y errores queda en `logica.js` o `logica.py`, con utilidades comunes en `compartido/`.

La dependencia va del principal al auxiliar. El principal entrega sus expresiones como datos; el auxiliar no importa ni vuelve a ejecutar el principal. Se retiraron los archivos `.fhirpath`, los marcadores `@factory`/`@check`/`@query` y la opción `--expressions`.

## Qué editar para la explicación

Los creadores declaran:

- `fabrica`: una expresión Type Factory que construye el Patient.
- `comprobaciones`: expresiones FHIRPath que deben devolver exactamente `[true]`.
- `consultas`: expresiones FHIRPath que leen y procesan datos del recurso.

Los lectores declaran únicamente `consultas`; cada etiqueta se convierte en el título de una tarjeta HTML. Estos nombres son parámetros del auxiliar, no palabras reservadas de FHIRPath. El contenido de las cadenas es la expresión interpretada por el motor.

Por ejemplo, un principal JavaScript de lectura tiene esta forma:

```js
import { ejecutar } from './logica.js';

await ejecutar({
  consultas: {
    'Correo electrónico': "Patient.telecom.where(system = 'email').value",
    'Cantidad de nombres': 'Patient.name.count()'
  }
});
```

En Python:

```python
from logica import ejecutar

ejecutar(
    consultas={
        "Correo electrónico": "Patient.telecom.where(system = 'email').value",
        "Cantidad de nombres": "Patient.name.count()",
    }
)
```

Editar las cadenas de los principales y volver a ejecutarlos permite cambiar el recurso generado o las consultas sin modificar la lógica. La construcción usa una cadena multilínea: comillas invertidas en JavaScript y comillas triples en Python. `%demoKey` se proporciona como variable de contexto, sin interpolarla en la expresión.

## Librerías y ambientes

| Lenguaje | Cliente REST FHIR | Type Factory | Lectura FHIRPath |
|---|---|---|---|
| JavaScript | `fhir-kit-client 2.0.3` | `fhirpath 6.0.0` | `fhirpath 6.0.0` |
| Python | `fhirpy 2.3.3` | Puente local a `fhirpath 6.0.0` con Node.js | `fhirpathpy 3.0.3` |

**Python requiere Node.js para Type Factory.** `fhirpathpy` no implementa `%factory` en la versión verificada. La lógica Python envía la expresión `fabrica` al puente `factory-bridge.cjs`; las comprobaciones, consultas, HTTP y generación HTML se ejecutan en Python.

JavaScript configura `"type": "module"` en su `package.json` para ejecutar los principales `.js` con `import` y `await`. Ambos ejemplos comparten `node_modules/`. Python comparte `.venv/` y tiene su propio `node_modules/` para el puente. Los manifiestos fijan versiones; los ambientes y `salidas/` se excluyen de Git. Conservar la estructura del proyecto al copiarlo.

Consultar [JavaScript/readme.md](JavaScript/readme.md), [Python/readme.md](Python/readme.md), la [evaluación de librerías](evaluacion-librerias.md) y el [informe de verificación](verificacion.md).

## Resultados y consideraciones

El creador guarda el recurso local, la respuesta del POST, el ID y el recurso releído. `resultados-creacion-fhirpath.json` conserva comprobaciones y consultas, con secciones `local` y `servidor`. El lector genera `patient-leido.json`, `resultados-fhirpath.json` y `patient.html`. Cada lenguaje tiene su propio directorio `salidas/`.

El servidor predeterminado es `http://fhirserver.hl7fundamentals.org/fhir`. Se consulta `/metadata` y se exige FHIR R4 `4.0.1`. FHIRPath se evalúa localmente; el servidor recibe JSON estándar.

- Utilizar los datos ficticios del laboratorio: el servidor es público y utiliza HTTP.
- `factory-json.cjs` adapta la salida de fábrica a JSON: obtiene el tipo del nodo y convierte campos repetibles raíz en arreglos. Su alcance es el Patient mostrado, no un serializador universal.
- `withProperty` en la versión usada acepta un solo valor. El ejemplo utiliza un identificador, un nombre, un contacto y una dirección; `HumanName` genera dos nombres de pila.
- Las comprobaciones FHIRPath son didácticas; no sustituyen validación integral de perfiles o terminologías.
- El HTML es autocontenido, sin peticiones desde el navegador ni requisitos de CORS. Todos los valores se escapan.
- No se reintentan POST automáticamente. Ante un fallo posterior a la creación, usar el ID guardado antes de intentar otro envío.

## Pruebas

Desde `Week5/FHIRpath`:

```sh
Python/.venv/bin/python -m unittest discover -s pruebas -v
```

Las pruebas ejecutan los cuatro principales `.js`/`.py` contra un servidor efímero en `127.0.0.1`. Verifican las importaciones, POST/GET, generación HTML y cambios de expresiones en copias temporales de los principales, manteniendo intacta su lógica auxiliar. No crean pacientes en el servidor público.
