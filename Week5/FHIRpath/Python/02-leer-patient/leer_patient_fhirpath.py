from logica import ejecutar

# Expresiones del ejemplo; la lógica de ejecución está en logica.py.
ejecutar(
    # FHIRPath: leer y procesar los datos del Patient.
    consultas={
      "ID del servidor": "Patient.id",
      "Nombre oficial": "Patient.name.where(use = 'official').select(given.join(' ') & ' ' & family)",
      "Todos los nombres": "Patient.name.select((given.join(' ') & ' ' & family).trim())",
      "Género administrativo": "Patient.gender",
      "Fecha de nacimiento": "Patient.birthDate.toString()",
      "Registro activo": "Patient.active",
      "Correo electrónico": "Patient.telecom.where(system = 'email').value",
      "Ciudad": "Patient.address.city",
      "Identificadores": "Patient.identifier.select(system & ' | ' & value)",
      "Cantidad de nombres": "Patient.name.count()"
    },
)
