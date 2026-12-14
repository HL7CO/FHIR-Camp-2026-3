# Python: principales FHIRPath y lógica auxiliar

## Cómo ejecutar los scripts principales

Abre una terminal en `Week5/FHIRpath/Python`. Desde la raíz del repositorio puedes entrar con `cd Week5/FHIRpath/Python`. Si falta `.venv/` o `node_modules/`, consulta [Librerías y ambiente](#librerías-y-ambiente).

Los comandos usan directamente el intérprete de `.venv` e importan `logica.py` automáticamente. El creador también necesita Node.js para evaluar `%factory`, incluso en modo local.

### Crear el Patient y abrir el visor sin conexión

```sh
.venv/bin/python 01-crear-patient/crear_patient_fhirpath.py --dry-run
.venv/bin/python 02-leer-patient/leer_patient_fhirpath.py --input salidas/patient-generado.json
open salidas/patient.html
```

1. El creador evalúa FHIRPath Type Factory y guarda el recurso en `salidas/patient-generado.json`. Con `--dry-run` todo ocurre en tu equipo.
2. El lector usa `--input` para consultar ese archivo con `fhirpathpy` y generar `salidas/patient.html`.
3. En macOS, `open` abre el visor con las expresiones y sus resultados. También puedes abrir el archivo con doble clic.

### Crear y leer en el servidor de pruebas

**Cada ejecución del primer comando crea un nuevo Patient ficticio en el servidor.** El segundo recupera el recurso con el ID guardado en `salidas/ultimo-patient.json`. Una ejecución local con `--dry-run` conserva el último ID remoto.

```sh
.venv/bin/python 01-crear-patient/crear_patient_fhirpath.py
.venv/bin/python 02-leer-patient/leer_patient_fhirpath.py
open salidas/patient.html
```

Para ver un Patient existente, usa solo el lector y sustituye `ID_DEL_PATIENT` por su ID.

```sh
.venv/bin/python 02-leer-patient/leer_patient_fhirpath.py --id ID_DEL_PATIENT
open salidas/patient.html
```

## Organización

| Función | Archivo principal que se ejecuta | Lógica adicional |
|---|---|---|
| Crear Patient | [01-crear-patient/crear_patient_fhirpath.py](01-crear-patient/crear_patient_fhirpath.py) | [01-crear-patient/logica.py](01-crear-patient/logica.py) |
| Leer y generar HTML | [02-leer-patient/leer_patient_fhirpath.py](02-leer-patient/leer_patient_fhirpath.py) | [02-leer-patient/logica.py](02-leer-patient/logica.py) |

Abrir los principales para explicar o modificar FHIRPath. Contienen las expresiones y sus etiquetas, más una importación y una llamada mínima para ejecutarlas:

```python
from logica import ejecutar

ejecutar(consultas={"Ciudad": "Patient.address.city"})
```

El módulo `logica.py` vecino se importa automáticamente y gestiona argumentos, motor, HTTP, archivos, HTML y errores. No se ejecuta por separado. Los servicios compartidos siguen en `compartido/comun.py`.

## Librerías y ambiente

- `fhirpy 2.3.3`: cliente REST FHIR síncrono.
- `fhirpathpy 3.0.3`: evaluación FHIRPath en Python con modelo R4.
- `fhirpath 6.0.0`: motor Type Factory invocado mediante Node.js.

**Type Factory requiere el puente Node.js.** `fhirpathpy` no implementa `%factory` en la versión verificada. El auxiliar de creación envía la expresión `fabrica` a `compartido/factory-bridge.cjs`. Las comprobaciones y consultas se evalúan con `fhirpathpy`. El lector HTML no invoca Node.js. La construcción no es una implementación exclusivamente Python de Type Factory.

Requiere Python >=3.10 y Node.js >=20 para el creador. Probado con Python `3.14.8` y Node.js `22.11.0`. Desde `Week5/FHIRpath/Python`, para reconstruir el ambiente:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci --ignore-scripts
```

La entrega local ya está instalada. Ambos ejemplos comparten `.venv/`. `requirements.in` fija dependencias directas, `requirements.txt` fija la instalación comprobada y `package-lock.json` fija el puente Node. No trasladar `.venv` entre equipos o directorios: recrearla.

## 1. Crear un Patient

Editar `01-crear-patient/crear_patient_fhirpath.py`. El argumento `fabrica` contiene la expresión completa de Type Factory en una cadena de comillas triples. `comprobaciones` contiene expresiones que deben devolver `[true]` y `consultas` contiene expresiones para extraer datos del Patient.

El principal llama a `ejecutar(...)` con sus expresiones. `logica.py` transmite `fabrica` y la variable `%demoKey` como datos JSON al puente, sin shell, y recibe el Patient serializado. Luego evalúa las comprobaciones y consultas con `fhirpathpy.evaluate`. En el modo remoto consulta `/metadata`, hace POST mediante `fhirpy`, guarda el ID y realiza un GET.

Los resultados se guardan en `salidas/resultados-creacion-fhirpath.json`, separados en `local` y `servidor`. El Patient se construye con Type Factory; el auxiliar Python no reconstruye sus campos con un diccionario. El puente tiene timeout de 30 segundos.

## 2. Leer un Patient y generar HTML

Editar las cadenas de `consultas` en `02-leer-patient/leer_patient_fhirpath.py`. Por ejemplo:

```python
from logica import ejecutar

ejecutar(
    consultas={
        "Nombre oficial": "Patient.name.where(use = 'official').select(given.join(' ') & ' ' & family)",
        "Correo electrónico": "Patient.telecom.where(system = 'email').value",
    }
)
```

El auxiliar obtiene el Patient, evalúa las consultas y entrega las colecciones al renderizador. Cada etiqueta identifica una tarjeta HTML. Los valores se escapan; los datos ausentes se muestran como «Sin dato» y `false` se conserva.

## Edición, opciones y resultados

Editar las expresiones dentro del principal y volver a ejecutar ese archivo es suficiente. Ya no se utilizan archivos `.fhirpath`, marcadores ni `--expressions`.

Ambos principales admiten `--base-url URL`, `--out DIR` y `--help`. El creador añade `--demo-key TEXTO` y `--dry-run`; el lector, `--id ID` o `--input ARCHIVO`. No combinar `--input` con `--id` o `--base-url`. Para una práctica independiente:

```sh
.venv/bin/python 01-crear-patient/crear_patient_fhirpath.py --dry-run --out salidas/ejercicio
.venv/bin/python 02-leer-patient/leer_patient_fhirpath.py --input salidas/ejercicio/patient-generado.json --out salidas/ejercicio
```

Las rutas explícitas de `--input` y `--out` son relativas al directorio de trabajo de la terminal. La dependencia `from logica import ejecutar` se resuelve junto al principal.

La URL base se configura con `--base-url` o `FHIR_BASE_URL`; por defecto es `http://fhirserver.hl7fundamentals.org/fhir`. El lector conserva la URL del último Patient salvo configuración explícita. Se normaliza el sufijo `/Patient/`. Las peticiones tienen timeout de 30 segundos y exigen servidor R4 `4.0.1`.

En `salidas/` se guardan `patient-generado.json`, `resultados-creacion-fhirpath.json`, `respuesta-creacion.json`, `ultimo-patient.json`, `patient-servidor.json`, `patient-leido.json`, `resultados-fhirpath.json` y `patient.html`. JavaScript mantiene su propio directorio con los mismos nombres.

Cada ejecución remota del creador genera otro paciente ficticio. No se reintenta el POST automáticamente. Ante un fallo posterior al POST, usar el ID guardado; si la respuesta no contiene ID, revisarla antes de repetir. Los errores terminan con código distinto de cero.

Las comprobaciones son didácticas y no sustituyen validación integral de perfiles. Usar los datos ficticios en este servidor público. Las limitaciones del adaptador y del puente están en [la evaluación](../evaluacion-librerias.md). El [README general](../readme.md) describe las pruebas repetibles.
