"""Lógica auxiliar de crear_patient_fhirpath.py; se invoca desde el principal."""
import argparse
from copy import deepcopy
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from uuid import uuid4
from fhirpathpy import evaluate
from fhirpathpy.models import models

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "compartido"))
from comun import (ROOT, DEFAULT_BASE, normalize_base, client_for, check_server,
                   require_patient, valid_id, write_json, prepare_program)


def procesar(patient, blocks, variables):
    require_patient(patient)
    rows = []
    for block in blocks:
        if block["kind"] == "factory":
            continue
        result = evaluate(deepcopy(patient), block["expression"], context=variables, model=models["r4"])
        if block["kind"] == "check" and (len(result) != 1 or result[0] is not True):
            raise ValueError(f"No se cumple «{block['label']}»: {block['expression']}")
        rows.append({key: block[key] for key in ("kind", "label", "expression")} | {"result": result})
    return rows


def main(programa):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default=os.getenv("FHIR_BASE_URL", DEFAULT_BASE))
    parser.add_argument("--out", type=Path, default=ROOT / "salidas")
    parser.add_argument("--demo-key", default=f"py-{uuid4()}")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    blocks = prepare_program(programa, "create")
    factory = next(block for block in blocks if block["kind"] == "factory")
    variables = {"demoKey": args.demo_key}
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Type Factory requiere Node.js >=20 y npm ci dentro de Python/.")
    result = subprocess.run([node, str(ROOT / "compartido/factory-bridge.cjs")],
                            input=json.dumps({"expression": factory["expression"], "variables": variables}),
                            text=True, encoding="utf-8", capture_output=True, timeout=30, check=False)
    if result.returncode:
        raise RuntimeError(f"Falló el motor Type Factory: {result.stderr.strip()}")
    patient = json.loads(result.stdout)
    local = procesar(patient, blocks, variables)
    out = args.out.resolve()
    write_json(out / "patient-generado.json", patient)
    write_json(out / "resultados-creacion-fhirpath.json", {"local": local})
    print(json.dumps({"fase": "local", "resultadosFHIRPath": local}, ensure_ascii=False, indent=2))
    if args.dry_run:
        print(f"Simulación local: {out / 'patient-generado.json'}. No se envió al servidor.")
        return
    base = normalize_base(args.base_url)
    client = client_for(base)
    check_server(client, ["create", "read"])
    created = client.execute("Patient", method="post", data=patient)
    write_json(out / "respuesta-creacion.json", created)
    try:
        patient_id = valid_id(created.get("id") if isinstance(created, dict) else None)
    except ValueError as exc:
        raise RuntimeError("El POST terminó sin un Patient con ID. Revisa respuesta-creacion.json y el servidor antes de repetirlo: podría haberse creado.") from exc
    write_json(out / "ultimo-patient.json", {"id": patient_id, "baseUrl": base, "demoKey": args.demo_key})
    read_back = client.get("Patient", patient_id)
    servidor = procesar(read_back, blocks, variables)
    write_json(out / "patient-servidor.json", read_back)
    write_json(out / "resultados-creacion-fhirpath.json", {"local": local, "servidor": servidor})
    print(f"Creado y releído con FHIRPath: {base}/Patient/{patient_id}")


def ejecutar(**programa):
    try:
        main(programa)
    except Exception as error:
        print(f"Error: {error}", file=sys.stderr)
        sys.exit(1)
