import hashlib
import io
from pathlib import Path
import subprocess
import tarfile
import tempfile
import unittest
from unittest.mock import patch

from ai_lab_snapshot import install, sync
import json


def fixture(names=('src/core.ts',), kind=tarfile.REGTYPE):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w', pax_headers={'comment': 'a' * 40}) as tar:
        for name in names:
            item = tarfile.TarInfo(name)
            item.type = kind
            if kind in (tarfile.SYMTYPE, tarfile.LNKTYPE):
                item.linkname = '../outside'
            item.size = 1 if kind == tarfile.REGTYPE else 0
            tar.addfile(item, io.BytesIO(b'x'))
    return buf.getvalue()


def pin(data):
    return dict(commit='a' * 40, sha256=hashlib.sha256(data).hexdigest(), files=['src/core.ts'])


class Tests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.data = fixture()
        self.lock = pin(self.data)

    def reject(self, data, lock):
        with self.assertRaises((ValueError, tarfile.ReadError)):
            install(data, lock, self.root)
        self.assertEqual(list(self.root.iterdir()), [])

    def test_git_and_repeat(self):
        def git(*args):
            return subprocess.check_output(['git', *args], cwd=self.root)
        git('init', '-q', '-b', 'main')
        (self.root / 'src').mkdir()
        (self.root / 'src/core.ts').write_text('sample')
        git('add', 'src/core.ts')
        commit = git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
                     'commit-tree', git('write-tree').strip().decode(), '-m', 'fixture').decode().strip()
        data = git('archive', '--format=tar', commit, '--', 'src/core.ts')
        lock = dict(pin(data), commit=commit)
        self.assertEqual(install(data, lock, self.root), 'installed')
        def state():
            return [(p, p.stat().st_ino, p.stat().st_mtime_ns) for p in (self.root / commit).rglob('*')]
        before = state()
        self.assertEqual(install(data, lock, self.root), 'unchanged')
        self.assertEqual(before, state())
        self.assertEqual((self.root / commit / 'src/core.ts').read_text(), 'sample')
        # A real Git tree with a disallowed prefix must never enter the host.
        (self.root / 'snapshot.json').write_text(json.dumps(lock))
        with self.assertRaises(ValueError):
            sync(self.root, self.root)
        (self.root / 'src/core').mkdir()
        (self.root / 'src/core/a.ts').write_text('test')
        git('add', 'src/core/a.ts')
        commit = git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
                     'commit-tree', git('write-tree').strip().decode(), '-m', 'core').decode().strip()
        files = ['src/core/a.ts']
        data = git('archive', '--format=tar', commit, '--', *files)
        (self.root / 'snapshot.json').write_text(json.dumps(dict(pin(data), commit=commit, files=files)))
        self.assertEqual(sync(self.root, self.root), 'installed')
        self.assertEqual(sync(self.root, self.root), 'unchanged')
        self.assertEqual((self.root / 'core/a.ts').read_text(), 'test')

    def test_pins(self):
        for commit in ('a'*7, 'b'*40, '0'*40, '../outside'):
            self.reject(self.data, dict(self.lock, commit=commit))
        self.reject(self.data + b'x', self.lock)

    def test_paths(self):
        for name in ('../x', '/absolute', 'src/../x', 'src//x', '.git/config',
                     'src/./x', 'C:/test', 'src\\x', 'src/not-allowed'):
            data = fixture([name])
            self.reject(data, pin(data))
        for names in (['src/core.ts']*2, ['src/core.ts','src/Core.ts'], []):
            data = fixture(names)
            self.reject(data, pin(data))

    def test_links(self):
        for kind in (tarfile.SYMTYPE, tarfile.LNKTYPE, tarfile.FIFOTYPE):
            data = fixture(kind=kind)
            self.reject(data, pin(data))

    def test_failure_cleanup(self):
        with patch.object(Path, 'rename', side_effect=OSError('interrupted')):
            with self.assertRaises(OSError):
                install(self.data, self.lock, self.root)
        self.assertEqual(list(self.root.iterdir()), [])

    def test_existing_link(self):
        target = self.root / self.lock['commit']
        target.symlink_to(self.root)
        with self.assertRaises((ValueError, tarfile.ReadError)):
            install(self.data, self.lock, self.root)
        self.assertTrue(target.is_symlink())

    def test_drift(self):
        install(self.data, self.lock, self.root)
        path = self.root / self.lock['commit'] / 'src/core.ts'
        path.write_text('user change')
        with self.assertRaises((ValueError, tarfile.ReadError)):
            install(self.data, self.lock, self.root)
        self.assertEqual(path.read_text(), 'user change')
