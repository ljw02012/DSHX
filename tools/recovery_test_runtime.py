"""从独立 recovery 锁的本地归档建立并逐字节验证宿主夹具，不联网。

准备：python3 tools/recovery_test_runtime.py --prepare --archive /path/to/recovery-dsh-runtime.bin
使用：DSHA_TEST_RECOVERY_RUNTIME=<上条命令输出> node tools/test-recovery-profile-boot.mjs
仅解开锁定 DSH 归档的 node_modules；不需要 Ubuntu 或 700MB 固定输入包。
"""
import argparse
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import posixpath
import re
import shutil
import stat
import tarfile
import tempfile
from recovery_runtime_overlay import CAPSULE_DEPENDENCIES

ROOT = Path(__file__).resolve().parents[1]
PREFIX = 'usr/local/lib/node_modules/'
MARKER = 'dsha-recovery-test-runtime.json'


def digest(stream):
    value = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        value.update(chunk)
    return value.hexdigest()


def lock(root):
    value = json.loads((root / 'tools/recovery-runtime/lock.json').read_text(encoding='utf8'))
    rows = [row for row in value.get('archives', []) if row.get('asset') == 'recovery-dsh-runtime.bin']
    if value.get('schema') != 1 or len(rows) != 1 or not re.fullmatch(r'[a-f0-9]{64}', rows[0].get('sha256', '')):
        raise ValueError('RECOVERY_TEST_LOCK_INVALID')
    return value['dshVersion'], rows[0]


@contextmanager
def checked_archive(archive, row):
    archive = Path(archive)
    if archive.is_symlink() or not archive.is_file():
        raise ValueError('RECOVERY_TEST_ARCHIVE_MISSING: restore the independently pinned ' + row['asset']
                         + '; run tools/recovery_test_runtime.py --prepare --archive <local archive>; no download is performed')
    with archive.open('rb') as stream:
        before = os.fstat(stream.fileno())
        if digest(stream) != row['sha256']:
            raise ValueError('RECOVERY_TEST_ARCHIVE_HASH: expected ' + row['sha256'])
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode='r|gz') as bundle:
            yield bundle
        after = os.fstat(stream.fileno())
        if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
            raise ValueError('RECOVERY_TEST_ARCHIVE_CHANGED')


def archive_entries(bundle, output=None):
    """只接受模块树内的普通文件和相对链接；链接在文件全部写完后创建。"""
    entries = {'node_modules': {'type': 'directory'}}
    for item in bundle:
        name = item.name.removeprefix('./').rstrip('/')
        if not name.startswith(PREFIX):
            continue
        if '\\' in name or posixpath.normpath(name) != name or name.startswith('/'):
            raise ValueError('RECOVERY_TEST_ARCHIVE_PATH:' + name)
        relative = 'node_modules/' + name[len(PREFIX):]
        if relative in entries and not (item.isdir() and entries[relative]['type'] == 'directory'):
            raise ValueError('RECOVERY_TEST_ARCHIVE_DUPLICATE:' + relative)
        for parent in PurePosixPath(relative).parents:
            if str(parent) == '.':
                continue
            if str(parent) in entries and entries[str(parent)]['type'] != 'directory':
                raise ValueError('RECOVERY_TEST_ARCHIVE_PARENT:' + relative)
            entries[str(parent)] = {'type': 'directory'}
        destination = output / relative if output else None
        if item.isdir():
            entry = {'type': 'directory'}
        elif item.isfile():
            with bundle.extractfile(item) as source:
                if destination:
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    with destination.open('xb') as target:
                        shutil.copyfileobj(source, target)
                    destination.chmod(item.mode & 0o777)
                    with destination.open('rb') as source:
                        file_hash = digest(source)
                else:
                    file_hash = digest(source)
            entry = {'type': 'file', 'sha256': file_hash, 'executable': item.mode & 0o111}
        elif item.issym():
            target = item.linkname
            resolved = posixpath.normpath(posixpath.join(posixpath.dirname(relative), target))
            if not target or '\\' in target or target.startswith('/') or not resolved.startswith('node_modules/'):
                raise ValueError('RECOVERY_TEST_ARCHIVE_LINK:' + relative)
            entry = {'type': 'link', 'target': target}
        else:
            raise ValueError('RECOVERY_TEST_ARCHIVE_TYPE:' + relative)
        entries[relative] = entry
    if entries.get('node_modules/@deepseek-ai/dsh/package.json', {}).get('type') != 'file':
        raise ValueError('RECOVERY_TEST_ARCHIVE_DSH_MISSING')
    if output:
        for name, entry in entries.items():
            if entry['type'] == 'directory':
                (output / name).mkdir(parents=True, exist_ok=True)
        for name, entry in entries.items():
            if entry['type'] == 'link':
                (output / name).symlink_to(entry['target'])
    return entries


def tree_entries(directory):
    entries = {}
    for base, dirs, files in os.walk(directory, followlinks=False):
        for name in dirs + files:
            file = Path(base) / name
            relative = file.relative_to(directory).as_posix()
            if relative == MARKER:
                if not stat.S_ISREG(file.lstat().st_mode):
                    raise ValueError('RECOVERY_TEST_MARKER_TYPE')
                continue
            mode = file.lstat().st_mode
            if stat.S_ISLNK(mode):
                if name in dirs:
                    dirs.remove(name)
                if not file.resolve(strict=True).is_relative_to(directory):
                    raise ValueError('RECOVERY_TEST_LINK_ESCAPE:' + relative)
                entry = {'type': 'link', 'target': os.readlink(file)}
            elif stat.S_ISDIR(mode):
                entry = {'type': 'directory'}
            elif stat.S_ISREG(mode):
                with file.open('rb') as stream:
                    entry = {'type': 'file', 'sha256': digest(stream), 'executable': mode & 0o111}
            else:
                raise ValueError('RECOVERY_TEST_TREE_TYPE:' + relative)
            entries[relative] = entry
    return entries


def capsule_entries(entries, root, output=None):
    """复用应急生产构建声明的模块依赖；逐字节绑定当前小型宿主资产。"""
    for asset, target in CAPSULE_DEPENDENCIES.items():
        if not target.startswith(PREFIX):
            continue
        relative = 'node_modules/' + target[len(PREFIX):]
        if relative in entries:
            raise ValueError('RECOVERY_TEST_CAPSULE_COLLISION:' + relative)
        source = root / 'app/src/main/assets' / asset
        if source.is_symlink() or not source.is_file():
            raise ValueError('RECOVERY_TEST_CAPSULE_MISSING:' + asset)
        with source.open('rb') as stream:
            entries[relative] = {'type': 'file', 'sha256': digest(stream), 'executable': 0}
        for parent in PurePosixPath(relative).parents:
            if str(parent) != '.':
                if str(parent) in entries and entries[str(parent)]['type'] != 'directory':
                    raise ValueError('RECOVERY_TEST_CAPSULE_PARENT:' + relative)
                entries[str(parent)] = {'type': 'directory'}
        if output:
            destination = output / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, destination)
            destination.chmod(0o644)
    return entries


def runtime(selected=None, root=ROOT):
    version, row = lock(root)
    selected = selected or os.environ.get('DSHA_TEST_RECOVERY_RUNTIME')
    if not selected:
        raise ValueError('RECOVERY_TEST_RUNTIME_REQUIRED: set DSHA_TEST_RECOVERY_RUNTIME from '
                         'python3 tools/recovery_test_runtime.py --prepare --archive <local pinned archive>; '
                         'DSHA_TEST_RUNTIME/current.json are not recovery inputs')
    directory = Path(selected).absolute()
    if directory.is_symlink() or not directory.is_dir() or directory.resolve() != directory:
        raise ValueError('RECOVERY_TEST_ROOT_ALIAS_OR_MISSING')
    marker = directory / MARKER
    if marker.is_symlink() or not marker.is_file():
        raise ValueError('RECOVERY_TEST_PROOF_MISSING: prepare a dedicated recovery fixture')
    proof = json.loads(marker.read_text(encoding='utf8'))
    if proof.get('schema') != 1 or proof.get('dshVersion') != version or proof.get('archiveSha256') != row['sha256']:
        raise ValueError('RECOVERY_TEST_IDENTITY_MISMATCH')
    # 不信任夹具自述的文件摘要；每次由锁定归档重新计算完整成员集。
    with checked_archive(proof['archive'], row) as bundle:
        expected = archive_entries(bundle)
    capsule_entries(expected, root)
    if tree_entries(directory) != expected:
        raise ValueError('RECOVERY_TEST_BYTES_OR_MEMBERS_CHANGED')
    actual = json.loads((directory / 'node_modules/@deepseek-ai/dsh/package.json').read_text(encoding='utf8'))
    if actual['version'] != version:
        raise ValueError('RECOVERY_TEST_VERSION_MISMATCH')
    return directory


def prepare(archive=None, output=None, root=ROOT):
    version, row = lock(root)
    archive = Path(archive or root / 'tools/recovery-runtime/archives' / row['asset']).absolute()
    output = Path(output or root / 'app/build/test-runtimes/recovery' / row['sha256']).absolute()
    if output.exists() or output.is_symlink():
        raise ValueError('RECOVERY_TEST_OUTPUT_EXISTS: choose a new dedicated output')
    # 先核验归档，再建立输出；只提取 DSH 模块，不解开 Ubuntu 基础环境。
    with checked_archive(archive, row) as bundle:
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix='recovery-fixture-', dir=output.parent) as temp:
            staging = Path(temp) / 'runtime'
            staging.mkdir()
            capsule_entries(archive_entries(bundle, staging), root, staging)
            actual = json.loads((staging / 'node_modules/@deepseek-ai/dsh/package.json').read_text(encoding='utf8'))
            if actual['version'] != version:
                raise ValueError('RECOVERY_TEST_VERSION_MISMATCH')
            proof = dict(schema=1, dshVersion=version, archive=str(archive), archiveSha256=row['sha256'])
            (staging / MARKER).write_text(json.dumps(proof) + '\n', encoding='utf8')
            staging.rename(output)
    return runtime(output, root)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--prepare', action='store_true')
    group.add_argument('--verify', action='store_true')
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    try:
        print(prepare(args.archive, args.output) if args.prepare else runtime())
    except (OSError, ValueError, KeyError, TypeError, tarfile.TarError) as error:
        parser.exit(1, str(error) + '\n')
