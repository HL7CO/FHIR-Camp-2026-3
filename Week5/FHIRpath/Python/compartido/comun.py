"""Carga de expresiones, cliente FHIR y presentación del laboratorio."""
from datetime import datetime, timezone
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit, urlunsplit

from fhirpy import SyncFHIRClient

ROOT = Path(__file__).resolve().parents[1]
RESOURCES = ROOT.parent / "recursos"
DEFAULT_BASE = "http://fhirserver.hl7fundamentals.org/fhir"


def prepare_program(programa, mode):
    """Prepara las expresiones declaradas por el script principal."""
    allowed = {"fabrica", "comprobaciones", "consultas"} if mode == "create" else {"consultas"}
    if not isinstance(programa, dict) or not set(programa).issubset(allowed):
        raise ValueError("Declaración de expresiones inválida.")
    blocks = []

    def expression(value):
        if not isinstance(value, str) or not value.strip():
            raise ValueError("Cada expresión FHIRPath debe ser un texto no vacío.")
        return value

    if mode == "create":
        blocks.append({"kind": "factory", "label": "", "expression": expression(programa.get("fabrica"))})
    for name, kind in [("comprobaciones", "check"), ("consultas", "query")]:
        group = programa.get(name, {})
        if not isinstance(group, dict):
            raise ValueError(f"{name} debe relacionar etiquetas con expresiones.")
        for label, value in group.items():
            if not isinstance(label, str) or not label.strip():
                raise ValueError("Cada expresión necesita una etiqueta no vacía.")
            blocks.append({"kind": kind, "label": label, "expression": expression(value)})
    if mode == "create" and not any(block["kind"] == "check" for block in blocks):
        raise ValueError("La creación requiere al menos una comprobación FHIRPath.")
    if mode == "read" and not blocks:
        raise ValueError("La lectura requiere al menos una consulta FHIRPath.")
    return blocks


def normalize_base(value):
    url = urlsplit(value)
    if url.scheme not in ("http", "https") or not url.netloc or url.query or url.fragment or url.username or url.password:
        raise ValueError("La URL base debe ser HTTP(S), sin credenciales, consulta ni fragmento.")
    path = url.path.rstrip("/")
    if path.endswith("/Patient"):
        path = path[:-len("/Patient")]
    return urlunsplit((url.scheme, url.netloc, path, "", ""))


def client_for(base):
    return SyncFHIRClient(base, extra_headers={"Prefer": "return=representation"},
                          requests_config={"timeout": 30})


def check_server(client, interactions):
    capability = client.execute("metadata", method="get")
    if capability.get("resourceType") != "CapabilityStatement" or capability.get("fhirVersion") != "4.0.1":
        raise ValueError(f"Se requiere FHIR R4 4.0.1; el servidor anuncia {capability.get('fhirVersion', 'una versión desconocida')}.")
    supported = {i["code"] for rest in capability.get("rest", []) if rest.get("mode") == "server"
                 for r in rest.get("resource", []) if r.get("type") == "Patient"
                 for i in r.get("interaction", [])}
    for interaction in interactions:
        if interaction not in supported:
            raise ValueError(f"El servidor no anuncia Patient/{interaction}.")


def require_patient(resource):
    if not isinstance(resource, dict) or resource.get("resourceType") != "Patient":
        raise ValueError("La respuesta no es un recurso Patient.")


def valid_id(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9.-]{1,64}", value):
        raise ValueError("ID FHIR ausente o inválido. Usa --id o ejecuta primero el creador.")
    return value


def read_json(file):
    return json.loads(Path(file).read_text(encoding="utf-8"))


def write_json(file, value):
    file = Path(file)
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def render(resource, source, mode, rows):
    require_patient(resource)
    cards, table = [], []
    for row in rows:
        text = " · ".join(json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v
                          for v in row["result"]) if row["result"] else "Sin dato"
        cards.append(f'<article><h2>{escape(row["label"])}</h2><p>{escape(text)}</p></article>')
        table.append(f'<tr><td>{escape(row["label"])}</td><td><code>{escape(row["expression"])}</code></td>'
                     f'<td><code>{escape(json.dumps(row["result"], ensure_ascii=False))}</code></td></tr>')
    replacements = {
        "SOURCE": escape(source), "ENGINE": "Python · fhirpathpy 3.0.3",
        "CARDS": "\n".join(cards), "ROWS": "\n".join(table),
        "JSON": escape(json.dumps(resource, ensure_ascii=False, indent=2)),
        "GENERATED": datetime.now(timezone.utc).isoformat(), "MODE": escape(mode),
    }
    template = (RESOURCES / "patient.html").read_text(encoding="utf-8")
    return re.sub(r"\{\{([A-Z]+)\}\}", lambda m: replacements[m[1]], template), rows
