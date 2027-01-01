"""Prepare a private review directory from the 2026-12-31 archive."""
import hashlib
import json
from pathlib import Path
import sys
import tarfile
import tempfile

prefix = "./v15-work/v152/mobile-site/"
server = prefix + "dist/server/index.js"
qr = prefix + "worker/assets/donate-vietqr.webp"
directory = Path(tempfile.mkdtemp(prefix="best-v172-"))
with tarfile.open(sys.argv[1], "r:gz") as archive:
    for member in archive:
        if member.name not in (server, qr) or not member.isfile():
            continue
        content = archive.extractfile(member).read()
        if member.name == server:
            if not content.startswith(b"const HTML="):
                raise ValueError("Unexpected server bundle")
            html, _ = json.JSONDecoder().raw_decode(content[11:].decode())
            if "Bản duyệt V17.2</title>" not in html:
                raise ValueError("Expected V17.2")
            (directory / "final.html").write_text(html, encoding="utf8")
        else:
            target = directory / qr
            target.parent.mkdir(parents=True)
            target.write_bytes(content)

for name in ("final.html", qr):
    print(hashlib.sha256((directory / name).read_bytes()).hexdigest(), name)
print(f"V172_PREVIEW_DIR={directory} npm run dev -- --hostname 127.0.0.1")
