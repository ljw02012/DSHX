#!/usr/bin/env python3
"""独立运行时描述：APK UI 版本仅作诊断，不参与受管运行时身份。"""
from source_text import write_text as write_source_text, matches_text
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import sys
from runtime_input_contract import load, asset_paths, launcher_paths, relative

ROOT = Path(__file__).resolve().parents[1]

# The descriptor uses explicit data-format evidence rather than deriving
# compatibility from a version number.  DSH 0.2.0-rc.2 keeps the same session
# and JSON storage readers as the shipped 0.1.7-rc.2 runtime (both runtimes
# expose the v4 session catalog and identical storage-json implementation), so
# an upgrade may read the previous runtime's records.  Keep this list narrow:
# a future runtime must add a reviewed entry here after comparing its readers.
READ_COMPATIBILITY = {
    '0.2.0-rc.2': ['dsh-0.1.7-rc.1', 'dsh-0.1.7-rc.2'],
    # build190: verified old storage and V4 none/zstd logs with the real new readers.
    # This is forward reading only; it does not authorize an old runtime rollback.
    '0.2.1-rc.2': ['dsh-0.1.7-rc.1', 'dsh-0.1.7-rc.2', 'dsh-0.2.0-rc.2'],
    # build193: the 75 actual data/config modules and four persistence helpers
    # match shipped build192 after the real rc3 builder/registry projection;
    # real API cross-write/reopen checks cover the direct rc2 -> rc3 transition.
    # This only declares forward reading. Complete-format status stays unknown,
    # and rollback still requires the archive/config fingerprint and RuntimeTrial.
    # See docs/runtime-data-compatibility-rc3-20261024.md. Do not infer older edges.
    '0.2.1-rc.3': ['dsh-0.2.1-rc.2'],
    # build213 (upstream dsh-v0.2.1-rc.5): all 31 data/storage reader packages
    # (75 JS modules) are byte-identical between the shipped rc3 archive and the
    # rc5 builder projection; the real rc3 -> rc5 API cross read/write/reopen
    # test passed. This is forward reading only; no rollback edge is declared.
    # See docs/runtime-data-compatibility-rc5.md. Do not infer older edges.
    '0.2.1-rc.5': ['dsh-0.2.1-rc.3'],
    # T55 (upstream dsh-v0.2.2-rc.1): unlike rc5, 14 of the 31 reader packages
    # changed bytes (storage-json, storage-domain, session-persistence-jsonl,
    # settings, app-boot ...). Evidence is NOT byte identity: the real
    # rc5-managed -> 0.2.2 (builder-patched data modules) API cross
    # write/read/reopen test passed all five phases. Forward reading only.
    # Known one-way writes: schedule unit v1 -> v2 on first write, app-boot
    # profile package.json normalization. See
    # docs/runtime-data-compatibility-0.2.2-rc.1.md. Do not infer older edges.
    '0.2.2-rc.1': ['dsh-0.2.1-rc.5'],
    # build360 (upstream dsh-v0.3.0-rc.4): rc.2 -> rc.4 data/storage reader packages
    # (storage-json, storage-domain, session-persistence-jsonl/sqlite, session-format,
    # settings, app-boot, credentials, workspace) are byte-identical after excluding
    # package metadata/docs; forward reading only, no rollback edge is declared.
    # UI setting panels and experimental session search changed; not data readers.
    '0.3.0-rc.4': ['dsh-0.3.0-rc.2'],
}

def digest(path):
    value = hashlib.sha256()
    with path.open('rb') as stream:
        for data in iter(lambda: stream.read(1024 * 1024), b''):
            value.update(data)
    return value.hexdigest()

def validate_installs(root, spec):
    """Managed release archives may install exactly one pinned, digested member.

    This stays here (not in runtime_input_contract.load) because that module is a
    recipe input of the fixed dsh-runtime archive; a gh-only rule must not force a
    dsh runtime rebuild. The installer repeats the same checks natively.
    """
    for row in spec['installs']:
        extract = row.get('extract')
        if extract is None:
            continue
        if not isinstance(extract, dict) or set(extract) != {'member', 'sha256'}:
            raise ValueError('RUNTIME_INSTALL_EXTRACT')
        if not relative(row['asset']).endswith('.tar.gz'):
            raise ValueError('RUNTIME_INSTALL_EXTRACT')
        relative(extract['member'])
        if not isinstance(extract['sha256'], str) or not re.fullmatch(r'[a-f0-9]{64}', extract['sha256']):
            raise ValueError('RUNTIME_INSTALL_EXTRACT')


def build_descriptor(root):
    root = Path(root)
    assets = root / 'app/src/main/assets'
    spec = load(root)
    validate_installs(root, spec)
    ci_spec = importlib.util.spec_from_file_location('descriptor_ci_assets', root / 'tools/ci-assets.py')
    ci_assets = importlib.util.module_from_spec(ci_spec)
    ci_spec.loader.exec_module(ci_assets)
    deferred = {name for name in ci_assets.NAMES if name.endswith(('.bin', '.tar.gz'))}
    deferred.add('node-runtime.tar.gz')
    available = {p.relative_to(assets).as_posix(): p
                 for p in asset_paths(root, spec, missing=deferred)}
    expected = {'managed-runtime-inputs.json', *spec['assetFiles'],
                *(row['asset'] for row in spec['installs'])}
    for tree in spec['assetTrees']:
        expected.update(path.relative_to(assets).as_posix()
                        for path in (assets / tree).rglob('*') if path.is_file())
    previous_path = assets / 'runtime-descriptor.json'
    previous = json.loads(previous_path.read_text(encoding='utf8')) if previous_path.is_file() else {}
    previous_inputs = previous.get('inputs', {})
    fixed = json.loads((root / 'tools/ci-build-inputs.lock.json').read_text(encoding='utf8'))
    node_rows = [row for row in fixed.get('archives', []) if row.get('asset') == 'node-runtime.tar.gz']
    if len(node_rows) != 1 or node_rows[0].get('url') != 'https://nodejs.org/dist/v24.22.3/node-v24.22.3-linux-arm64.tar.gz' \
            or type(node_rows[0].get('bytes')) is not int \
            or not re.fullmatch(r'[a-f0-9]{64}', str(node_rows[0].get('sha256', ''))):
        raise ValueError('NODE_RUNTIME_INPUT_LOCK')
    node_path = assets / 'node-runtime.tar.gz'
    node_digest = digest(node_path) if node_path.is_file() and not node_path.is_symlink() else node_rows[0]['sha256']
    if node_digest != node_rows[0]['sha256']:
        raise ValueError('NODE_RUNTIME_INPUT_PIN')
    inputs = {}
    for name, old_digest in previous_inputs.items():
        if name not in expected:
            continue
        if name == 'node-runtime.tar.gz':
            inputs[name] = node_digest
        elif name in available:
            inputs[name] = digest(available[name])
        elif name in deferred and isinstance(old_digest, str) \
                and re.fullmatch(r'[a-f0-9]{64}', old_digest):
            inputs[name] = old_digest
        else:
            raise ValueError('RUNTIME_DESCRIPTOR_INPUT_MISSING:' + name)
    for name in sorted(expected - inputs.keys()):
        if name == 'node-runtime.tar.gz':
            inputs[name] = node_digest
        elif name in available:
            inputs[name] = digest(available[name])
        else:
            old_digest = previous_inputs.get(name)
            if name not in deferred or not isinstance(old_digest, str) \
                    or not re.fullmatch(r'[a-f0-9]{64}', old_digest):
                raise ValueError('RUNTIME_DESCRIPTOR_INPUT_MISSING:' + name)
            inputs[name] = old_digest
    if set(inputs) != expected:
        raise ValueError('RUNTIME_DESCRIPTOR_INPUT_SET')
    inputs = dict(sorted(inputs.items(), key=lambda item: Path(item[0])))
    launchers = {name: digest(path) for name, path in launcher_paths(root, spec).items()}
    version = json.loads((root / 'tools/dsh-runtime/package.json').read_text(encoding='utf8'))['dependencies']['@deepseek-ai/dsh']
    previous = READ_COMPATIBILITY.get(version, [])
    contract = {'baseVersion': (assets / 'offline-rootfs.version').read_text().strip(),
                'dshVersion': version, 'launcherContract': 'DSHA_ARM64_V2',
                'launcherInputs': launchers, 'bridgeProtocol': 3,
                'dataRead': previous + ['dsh-' + version], 'dataWrite': 'dsh-' + version,
                'inputs': inputs}
    identity = hashlib.sha256(json.dumps(contract, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
    return dict(version=1, runtimeId=identity, **contract)

def main(args):
    output = build_descriptor(ROOT)
    target = ROOT / 'app/src/main/assets/runtime-descriptor.json'
    content = json.dumps(output, ensure_ascii=False, indent=2) + '\n'
    if args == ['--check']:
        if not matches_text(target,content,encoding='utf8'):
            raise SystemExit('运行时描述符与当前受管输入不一致；先运行 tools/prepare-runtime-descriptor.py --write 并审阅改动')
    elif args in ([], ['--write']):
        write_source_text(target,content,encoding='utf8')
    else:
        raise SystemExit('usage: prepare-runtime-descriptor.py [--check|--write]')
    print('runtime descriptor:', output['runtimeId'])

if __name__ == '__main__':
    main(sys.argv[1:])
