"""Lógica auxiliar de leer_patient_fhirpath.py; se invoca desde el principal."""
import argparse
from copy import deepcopy
import os
from pathlib import Path
import sys
from fhirpathpy import evaluate
from fhirpathpy.models import models

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "compartido"))
from comun import (ROOT, DEFAULT_BASE, normalize_base, client_for, check_server,
                   valid_id, read_json, write_json, render, require_patient, prepare_program)


def main(programa):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--id")
    parser.add_argument("--input", type=Path)
    parser.add_argument("--base-url")
    parser.add_argument("--out", type=Path, default=ROOT / "salidas")
    args = parser.parse_args()
    if args.input and (args.id or args.base_url):
        parser.error("--input no se combina con --id ni --base-url.")
    blocks = prepare_program(programa, "read")
    out = args.out.resolve()
    if args.input:
        patient = read_json(args.input)
        source = f"Archivo local: {args.input.name}"
        mode = "Modo local: sin consulta al servidor"
    else:
        last = {}
        if not args.id:
            try:
                last = read_json(out / "ultimo-patient.json")
            except FileNotFoundError:
                pass
        patient_id = valid_id(args.id or last.get("id"))
        base = normalize_base(args.base_url or os.getenv("FHIR_BASE_URL") or last.get("baseUrl") or DEFAULT_BASE)
        client = client_for(base)
        check_server(client, ["read"])
        patient = client.get("Patient", patient_id)
        source = f"{base}/Patient/{patient_id}"
        mode = "Lectura del servidor mediante el cliente FHIR"
    require_patient(patient)
    rows = [{"label": block["label"], "expression": block["expression"],
             "result": evaluate(deepcopy(patient), block["expression"], model=models["r4"])}
            for block in blocks]
    html, rows = render(patient, source, mode, rows)
    write_json(out / "patient-leido.json", patient)
    write_json(out / "resultados-fhirpath.json", rows)
    file = out / "patient.html"
    file.write_text(html, encoding="utf-8")
    print(f"Interfaz HTML: {file}")


def ejecutar(**programa):
    try:
        main(programa)
    except Exception as error:
        print(f"Error: {error}", file=sys.stderr)
        sys.exit(1)
