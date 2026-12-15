"""只构建示例目录中明确列出的文件。用法：python3 build.py out"""
import hashlib
import io
import json
import sys
from pathlib import Path
from zipfile import ZipFile, ZipInfo

SOURCE = Path(__file__).resolve().parent / "source"
SCHEMA = "https://schemas.agentskills.io/discovery/0.2.0/schema.json"
INDEX = Path(".well-known/agent-skills/index.json")
FILES = {
    "code-review": ["SKILL.md"],
    "readme-guide": ["SKILL.md", "scripts/check.py", "references/style-guide.md"],
}


def pack(files):
    buf = io.BytesIO()
    with ZipFile(buf, "w") as archive:
        for name, content in sorted(files.items()):
            info = ZipInfo(name, (2020, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content)
    return buf.getvalue()


def build(output):
    entries = []
    for name, paths in FILES.items():
        source = SOURCE / name
        files = {p: (source / ("SKILL.md.in" if p == "SKILL.md" else p)).read_bytes()
                 for p in paths}
        # 两份示例只有简单的 name 和 description。通用工具请使用 YAML 解析器。
        header = files["SKILL.md"].decode().split("---", 2)[1]
        meta = dict(line.split(": ", 1) for line in header.strip().splitlines())
        if meta["name"] != name:
            raise ValueError(name)
        single = paths == ["SKILL.md"]
        filename = "SKILL.md" if single else name + ".zip"
        data = files["SKILL.md"] if single else pack(files)
        sha = hashlib.sha256(data).hexdigest()
        url = f"/artifacts/{name}/{sha}/{filename}"
        dest = output / url.lstrip("/")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        entries.append({"name": name, "description": meta["description"],
                        "type": "skill-md" if single else "archive",
                        "url": url, "digest": "sha256:" + sha})

    index = output / INDEX
    index.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps({"$schema": SCHEMA, "skills": entries}, ensure_ascii=False, indent=2)
    temp = index.with_suffix(".tmp")
    temp.write_text(data + "\n", encoding="utf-8")
    temp.replace(index)
    return index


if __name__ == "__main__":
    print(build(Path(sys.argv[1])))
