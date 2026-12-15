"""只检查形如 [标题](docs/file.md) 的本地链接，作为打包测试样例。"""
import re
import sys
from pathlib import Path

doc = Path(sys.argv[1])
missing = 0
for number, line in enumerate(doc.read_text(encoding="utf-8").splitlines(), 1):
    for path in re.findall(r"\]\(([^()\s:#?]+)\)", line):
        if not path.startswith("/") and not (doc.parent / path).exists():
            print(f"{doc.name}:{number} missing {path}")
            missing += 1
sys.exit(int(missing > 0))
