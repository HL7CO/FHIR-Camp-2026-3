# Verificación de la entrega

Fecha: 14 de diciembre de 2026, zona horaria de referencia America/Bogota.

## Principales JavaScript y Python con lógica separada

Cada ejemplo se ejecuta desde `crear_patient_fhirpath.js`, `leer_patient_fhirpath.js`, `crear_patient_fhirpath.py` o `leer_patient_fhirpath.py`. El principal contiene expresiones, etiquetas y el enlace mínimo al auxiliar: importación y llamada a `ejecutar(...)`. `logica.js` o `logica.py` contiene la lógica adicional. Los archivos `.fhirpath` y sus marcadores fueron retirados. JavaScript declara `type: module` para ejecutar las entradas `.js` como ESM.

Después de este ajuste se ejecutaron diez pruebas locales desde los cuatro principales: **10/10 correctas**. No se crearon nuevos pacientes en el servidor público durante esta revisión. Los comandos npm apuntan a las entradas `.js`; los comandos Python ejecutan las entradas `.py` solicitadas.

## Entorno y dependencias

- Node.js `22.11.0`; npm `11.5.1`; Python `3.14.8`.
- JavaScript: `fhir-kit-client 2.0.3`, `fhirpath 6.0.0`.
- Python: `fhirpy 2.3.3`, `fhirpathpy 3.0.3`; puente Node con `fhirpath 6.0.0`.
- Instalación npm: 0 vulnerabilidades reportadas en ambos árboles en el momento de la instalación. No constituye una auditoría independiente.
- Dependencias fijadas mediante `package-lock.json` y `requirements.txt`.

## Pruebas locales

Se ejecutaron diez pruebas automatizadas, con casos para ambos lenguajes: **10/10 correctas**.

| Prueba | Resultado |
|---|---|
| Construcción mediante fábrica, igualdad del JSON entre lenguajes, cardinalidades y variables con comillas | Correcto |
| POST, GET, ID guardado, procesamiento FHIRPath y generación HTML | Correcto |
| Campos ausentes, nombres repetidos, booleano false y escape de contenido HTML | Correcto |
| HTTP 404 e identificador inválido | Error controlado esperado |
| Servidor con versión diferente de R4 | Se detiene antes del POST |
| POST rechazado con OperationOutcome | No registra una creación exitosa |
| Editar las expresiones del principal sin tocar la lógica | Cambia la ciudad del Patient y el resultado de una consulta añadida |
| Declarar consultas personalizadas multilínea en el principal | Cambian las tarjetas y resultados del HTML |
| Fábrica ausente/vacía, comprobaciones vacías, tipos incorrectos o expresión inválida | Error antes del POST |
| Comprobación que devuelve `1` en vez de `true` | Error antes del POST en ambos lenguajes |

También se ejecutaron por separado los cuatro scripts en modo local: los dos creadores con `--dry-run` y los dos lectores con `--input`.

## Prueba real inicial contra el servidor solicitado

Los siguientes envíos se realizaron en la versión inicial. La organización actual con principales `.js`/`.py` y módulos auxiliares se verificó con el servidor local de las pruebas y con ejecución sin red.

`GET http://fhirserver.hl7fundamentals.org/fhir/metadata` devolvió un CapabilityStatement con FHIR `4.0.1`, HAPI FHIR `7.6.0` y soporte de creación y lectura de Patient.

Se ejecutó **un POST de Patient ficticio por lenguaje**, seguido de su GET y evaluación FHIRPath:

| Lenguaje | Recurso creado y releído | Visor generado |
|---|---|---|
| JavaScript | [Patient/192091](http://fhirserver.hl7fundamentals.org/fhir/Patient/192091) | [Abrir HTML](JavaScript/salidas/patient.html) |
| Python | [Patient/192092](http://fhirserver.hl7fundamentals.org/fhir/Patient/192092) | [Abrir HTML](Python/salidas/patient.html) |

Los lectores hicieron una consulta adicional de esos mismos recursos para generar sus interfaces. Los JSON de respuesta, recursos releídos y colecciones FHIRPath quedaron en los directorios `salidas/`. No se modificaron ni eliminaron otros recursos. La permanencia de estos ID depende del servidor público de pruebas.

## Límites de la verificación

- Se comprobó el contenido generado, la selección FHIRPath y el escape HTML. La apertura visual mediante el navegador automatizado fue bloqueada por su política de URLs `file://`; por ello no se afirma una inspección visual del renderizado.
- No se ejecutó validación integral de perfiles mediante `$validate` ni un validador externo.
- `%factory` nativo en Python no está disponible en la versión evaluada. El puente a Node se ejecutó satisfactoriamente y su salida fue procesada por `fhirpathpy`.
- Los ensayos HTTP locales verifican errores y compatibilidad, pero no sustituyen pruebas de carga, disponibilidad o producción.
