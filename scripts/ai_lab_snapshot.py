"""Verify a pinned git archive and install an immutable tree in a trusted directory."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile
import unicodedata

LIMIT = 64 * 1024 * 1024


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def safe(name):
    require(type(name) is str and name.isprintable() and '\\' not in name
            and ':' not in name, 'invalid path')
    for part in name.split('/'):
        require(part not in ('', '.', '..') and part.casefold() != '.git'
                and part == part.rstrip(' .'), 'unsafe path')
    return unicodedata.normalize('NFC', name).casefold()


def verify(blob, lock):
    commit = lock['commit']
    require(re.fullmatch('[0-9a-f]{40}|[0-9a-f]{64}', commit)
            and int(commit, 16), 'expected full commit id')
    require(len(blob) <= LIMIT and hashlib.sha256(blob).hexdigest() == lock['sha256'],
            'archive size or SHA-256 mismatch')
    paths = lock['files']
    require(type(paths) is list and paths and len(paths) == len(set(map(safe, paths))),
            'expected unique file allowlist')
    allowed = set(paths)
    parents = {p.as_posix() for f in paths for p in Path(f).parents if p != Path('.')}
    entries, seen = {}, set()
    with tarfile.open(fileobj=io.BytesIO(blob), mode='r:') as archive:
        require(archive.pax_headers.get('comment') == commit, 'git commit mismatch')
        for item in archive:
            name = item.name
            key = safe(name)
            require(key not in seen, 'duplicate path')
            seen.add(key)
            require(not item.linkname and not item.sparse, 'links or sparse files forbidden')
            if item.isdir():
                require(name in parents, 'unexpected directory')
                continue
            require(item.type in (tarfile.REGTYPE, tarfile.AREGTYPE) and name in allowed
                    and 0 <= item.size <= LIMIT, 'unexpected file or type')
            entries[name] = archive.extractfile(item).read()
    require(set(entries) == allowed, 'incomplete snapshot')
    return entries


def install(blob, lock, root, *, vendor=False):
    entries = verify(blob, lock)
    root = Path(root).absolute()
    require(root.is_dir() and not any(p.is_symlink() for p in (root, *root.parents)),
            'expected existing trusted directory without symlinks')
    if vendor:
        require(all(name.startswith('src/core/') for name in entries), 'outside core')
        entries = {name[len('src/core/'):]: data for name, data in entries.items()}
    target = root / ('core' if vendor else lock['commit'])
    require(not target.is_symlink(), 'linked target')
    if target.exists():
        require(target.is_dir(), 'target is not a directory')
        expected = set(entries) | {str(p) for name in entries for p in Path(name).parents
                                   if p != Path('.')}
        actual = set()
        for path in target.rglob('*'):
            name = path.relative_to(target).as_posix()
            require(not path.is_symlink(), 'linked output')
            if name in entries:
                require(path.is_file() and path.stat().st_nlink == 1
                        and path.read_bytes() == entries[name], 'snapshot drift')
            else:
                require(path.is_dir(), 'unexpected output')
            actual.add(name)
        require(actual == expected, 'snapshot paths changed')
        return 'unchanged'
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        stage = Path(tmp) / 'payload'
        for name, data in entries.items():
            path = stage / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open('xb') as out:
                out.write(data)
        require(not os.path.lexists(target), 'target appeared during install')
        stage.rename(target)
    return 'installed'


def sync(repo, root):
    lock = json.loads((root / 'snapshot.json').read_text())
    commit = lock['commit']
    require(re.fullmatch('[0-9a-f]{40}|[0-9a-f]{64}', commit), 'invalid commit')
    git = ['git', '--no-replace-objects', '--literal-pathspecs', '-C', str(repo)]
    require(subprocess.check_output(git + ['cat-file', '-t', commit]) == b'commit\n',
            'not a commit')
    if 'tree' in lock:
        tree = subprocess.check_output(git + ['rev-parse', commit + ':src/core']).decode().strip()
        require(tree == lock['tree'], 'core tree mismatch')
        notices = root.parents[2] / 'public/notices/ai-lab'
        for name, digest in {**lock['notices'], 'dependencies.txt': lock['hostDependenciesSha256']}.items():
            safe(name)
            path = notices / name
            require('/' not in name and path.resolve() == path and path.is_file()
                    and hashlib.sha256(path.read_bytes()).hexdigest() == digest, 'notice drift')
            if name != 'dependencies.txt':
                source = subprocess.check_output(git + ['show', commit + ':public/notices/' + name])
                require(source == path.read_bytes(), 'upstream notice mismatch')
    for name in lock['files']:
        safe(name)
        require(name.startswith('src/core/'), 'outside core')
    blob = subprocess.check_output(git + ['archive', '--format=tar', commit, '--', *lock['files']])
    return install(blob, lock, root, vendor=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repo', type=Path, help='Local checkout of browser-ai-lab')
    args = parser.parse_args()
    print(sync(args.repo, Path(__file__).resolve().parents[1] / 'src/vendor/ai-lab'))
