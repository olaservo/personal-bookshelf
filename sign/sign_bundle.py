"""Detached C2PA content credential over a book bundle (books/<isbn>/bundle.c2pa).

C2PA has no embedding for JSON or Markdown, so the bundle is signed as a sidecar. The signed asset is
the bundle's file list: a canonical JSON document naming every bundle file with its SHA-256 and size.
Those are the same digests the Skills extension publishes for skill files, so a host can check an
unsigned skill digest against the signed one. The source EPUB or PDF is attached as an ingredient,
which records its hash (not its content), so the credential names the edition the bundle was derived from.

    uv run --project sign python sign/sign_bundle.py sign <bundle-dir> <book.epub|book.pdf>
    uv run --project sign python sign/sign_bundle.py verify <bundle-dir> [<bundle-path>=<copy> ...]

Signing uses C2PA_CERT and C2PA_KEY, defaulting to the C2PA test certificates from the c2pa-python
repo. Validators then report signingCredential.untrusted: the credential shows the files are the ones
signed and names the signer, and the reader's trust list decides what that is worth.
"""

import hashlib
import io
import json
import os
import sys
from pathlib import Path

from c2pa import Builder, C2paSignerInfo, Reader, Signer

CREDENTIAL = "bundle.c2pa"
ASSERTION = "org.personal-bookshelf.bundle"
OLD_ASSERTION = "org.oreilly-bookshelf.bundle"  # credentials signed before the rename
FIXTURES = Path(__file__).resolve().parents[3] / "c2pa" / "c2pa-python" / "tests" / "fixtures"
CERT = Path(os.environ.get("C2PA_CERT", FIXTURES / "es256_certs.pem"))
KEY = Path(os.environ.get("C2PA_KEY", FIXTURES / "es256_private.key"))
TSA_URL = os.environ.get("C2PA_TSA_URL", "http://timestamp.digicert.com")


def file_list(bundle: Path) -> dict:
    book = json.loads((bundle / "book.json").read_text(encoding="utf-8"))
    files = []
    for p in sorted(bundle.rglob("*")):
        if p.is_file() and p.name != CREDENTIAL:
            data = p.read_bytes()
            files.append({"file": p.relative_to(bundle).as_posix(), "sha256": hashlib.sha256(data).hexdigest(), "size": len(data)})
    return {"isbn": book["isbn"], "origin": book["origin"], "source": book["source"], "files": files}


def canonical(doc: dict) -> bytes:
    return json.dumps(doc, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def sign(bundle: Path, epub: Path) -> None:
    doc = file_list(bundle)
    book = json.loads((bundle / "book.json").read_text(encoding="utf-8"))
    definition = {
        "claim_generator_info": [{"name": "personal-bookshelf/derive", "version": "0.1.0"}],
        "title": f"{book['metadata']['title']} bundle ({doc['isbn']}, {doc['origin']})",
        "assertions": [
            # The bundle mixes model-written summaries with hand-written overlays, tools and skills.
            {"label": "c2pa.actions", "data": {"actions": [{
                "action": "c2pa.created",
                "digitalSourceType": "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia",
                "softwareAgent": {"name": "personal-bookshelf/derive"},
            }]}},
            {"label": ASSERTION, "data": doc},
        ],
    }
    builder = Builder(json.dumps(definition))
    builder.set_no_embed()
    with epub.open("rb") as f:
        mime = "application/pdf" if epub.suffix.lower() == ".pdf" else "application/epub+zip"
        builder.add_ingredient(json.dumps({"title": epub.name, "relationship": "inputTo"}), mime, f)
    signer = Signer.from_info(C2paSignerInfo(alg=b"es256", sign_cert=CERT.read_bytes(), private_key=KEY.read_bytes(), ta_url=TSA_URL.encode()))
    manifest = bytes(builder.sign(signer, "application/json", io.BytesIO(canonical(doc)), io.BytesIO()))
    (bundle / CREDENTIAL).write_bytes(manifest)
    print(f"sign: {CREDENTIAL} over {len(doc['files'])} files ({len(manifest)} bytes), signer cert {CERT.name}")


def verify(bundle: Path, extra: list[str]) -> int:
    manifest = (bundle / CREDENTIAL).read_bytes()
    doc = file_list(bundle)
    with Reader("application/json", stream=io.BytesIO(canonical(doc)), manifest_data=manifest) as reader:
        report = json.loads(reader.json())
    active = report["manifests"][report["active_manifest"]]
    results = report.get("validation_results", {}).get("activeManifest", {})
    failures = [f.get("code") for f in results.get("failure", [])]
    signed = next((a["data"] for a in active.get("assertions", []) if a.get("label") in (ASSERTION, OLD_ASSERTION)), None)
    print(json.dumps({
        "state": report.get("validation_state"),
        "signer": active.get("signature_info", {}).get("issuer"),
        "signed_at": active.get("signature_info", {}).get("time"),
        "failures": failures,
        "ingredients": [i.get("title") for i in active.get("ingredients", [])],
        "files": len(signed["files"]) if signed else 0,
    }))
    # A failure other than the untrusted test certificate means the files are not the ones signed.
    bad = [f for f in failures if f != "signingCredential.untrusted"]
    # Copies outside the bundle (an exported skill), given as <bundle-path>=<file>, checked against the signed digest.
    for pair in extra:
        name, _, local = pair.partition("=")
        entry = next((f for f in (signed or {}).get("files", []) if f["file"] == name), None)
        ok = entry is not None and hashlib.sha256(Path(local).read_bytes()).hexdigest() == entry["sha256"]
        print(f"{'ok' if ok else 'MISMATCH'} {name} = {local}")
        if not ok:
            bad.append(f"file:{name}")
    return 1 if bad else 0


if __name__ == "__main__":
    cmd, bundle, *rest = sys.argv[1:]
    if cmd == "sign":
        sign(Path(bundle), Path(rest[0]))
    elif cmd == "verify":
        sys.exit(verify(Path(bundle), rest))
    else:
        sys.exit(f"unknown command {cmd}")
