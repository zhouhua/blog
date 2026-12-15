"""使用 skills 1.11.0 在临时目录验收本地打包结果。"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile

from build import build, pack


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        self.server.requests.append(self.path)
        super().do_GET()


def check(root, selection, fault=None):
    public = root / "public"
    index = build(public)
    doc = json.loads(index.read_text(encoding="utf-8"))
    entry = next(s for s in doc["skills"] if s["name"] == "readme-guide")
    artifact = public / entry["url"].lstrip("/")
    if fault == "digest":
        with ZipFile(artifact, "a") as z:
            z.writestr("extra.txt", "additional file")
    elif fault == "folder":
        with ZipFile(artifact) as z:
            data = pack({"readme-guide/" + p: z.read(p) for p in z.namelist()})
        artifact.write_bytes(data)
        sha = hashlib.sha256(data).hexdigest()
        entry["digest"] = "sha256:" + sha
        entry["url"] = f"/artifacts/readme-guide/{sha}/readme-guide.zip"
        dest = public / entry["url"].lstrip("/")
        dest.parent.mkdir(parents=True)
        dest.write_bytes(data)
        index.write_text(json.dumps(doc), encoding="utf-8")

    target = root / "project"
    home = root / "home"
    target.mkdir()
    home.mkdir()
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(public))) as server:
        server.requests = []
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            origin = "http://127.0.0.1:" + str(server.server_port)
            result = subprocess.run(
                ["skills", "add", origin, "--skill", selection, "-a", "codex", "-y"],
                cwd=target, text=True, capture_output=True, timeout=30,
                env={**os.environ, "HOME": str(home), "CODEX_HOME": str(home / ".codex"),
                     "DO_NOT_TRACK": "1", "CI": "1"})
        finally:
            server.shutdown()
            thread.join()

    installed = target / ".agents/skills"
    names = sorted(p.parent.name for p in installed.glob("*/SKILL.md"))
    downloads = [url.split("/")[2] for url in server.requests if url.startswith("/artifacts/")]
    print(selection, fault or "ok", "downloads:", sorted(downloads), "installed:", names)
    if fault:
        code = "SKILLS_WELLKNOWN_DIGEST_MISMATCH" if fault == "digest" else "SKILLS_NO_MATCHING_SKILLS"
        assert result.returncode != 0 and not names and code in result.stdout + result.stderr, result
        return
    assert result.returncode == 0, result
    assert names == (["code-review", "readme-guide"] if selection == "*" else [selection])
    assert sorted(downloads) == ["code-review", "readme-guide"]
    if "readme-guide" in names:
        guide = installed / "readme-guide"
        assert (guide / "references/style-guide.md").is_file()
        (target / "README.md").write_text("[Guide](missing.md)\n", encoding="utf-8")
        cmd = [sys.executable, str(guide / "scripts/check.py"), "README.md"]
        broken = subprocess.run(cmd, cwd=target, capture_output=True, text=True)
        assert broken.returncode == 1 and "README.md:1 missing missing.md" in broken.stdout
        (target / "missing.md").touch()
        subprocess.run(cmd, cwd=target, check=True)


if __name__ == "__main__":
    for case in [("readme-guide",), ("code-review",), ("*",),
                 ("readme-guide", "digest"), ("readme-guide", "folder")]:
        with tempfile.TemporaryDirectory() as directory:
            check(Path(directory), *case)
