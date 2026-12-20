#!/usr/bin/env python3
"""小型 tar 夹具验证 recovery runtime 的独立 lock、重建与篡改拒绝。"""
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import os
import subprocess
import sys

import recovery_test_runtime as MODULE

def load(name, file):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(file))
    result = importlib.util.module_from_spec(spec); spec.loader.exec_module(result)
    return result


HOST = load('recovery_host_runner_test', 'run-host-tests.py')
STABILITY = load('recovery_stability_test', 'verify-stability.py')


class RecoveryRuntimeFixtureTests(unittest.TestCase):
    def fixture(self, root, extra_members=(), package_version='0.2.2-rc.1'):
        lock_dir = root / 'tools/recovery-runtime'
        lock_dir.mkdir(parents=True)
        archive = root / 'recovery-dsh-runtime.bin'
        package = json.dumps({'version': package_version}, separators=(',', ':')).encode() + b'\n'
        with tarfile.open(archive, 'w:gz') as bundle:
            for name, content in (
                ('usr/local/lib/node_modules/@deepseek-ai/dsh/package.json', package),
                ('usr/local/lib/node_modules/@deepseek-ai/dsh/lib/bin.js', b'#!/usr/bin/env node\n'),
            ):
                member = tarfile.TarInfo(name); member.size = len(content); member.mode = 0o755
                bundle.addfile(member, io.BytesIO(content))
            for member, content in extra_members:
                bundle.addfile(member, io.BytesIO(content) if content is not None else None)
        lock = {'schema': 1, 'dshVersion': '0.2.2-rc.1', 'archives': [
            {'asset': 'recovery-dsh-runtime.bin', 'sha256': hashlib.sha256(archive.read_bytes()).hexdigest()}]}
        (lock_dir / 'lock.json').write_text(json.dumps(lock), encoding='utf8')
        for asset, target in MODULE.CAPSULE_DEPENDENCIES.items():
            if target.startswith(MODULE.PREFIX):
                file = root / 'app/src/main/assets' / asset
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_text('synthetic capsule: ' + asset, encoding='utf8')
        return archive

    def test_prepare_verifies_archive_and_materializes_isolated_tree(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root); output = root / 'fixture'
            runtime = MODULE.prepare(archive, output, root)
            self.assertEqual(runtime, output)
            self.assertEqual(json.loads((runtime / 'node_modules/@deepseek-ai/dsh/package.json').read_text())['version'], '0.2.2-rc.1')
            self.assertEqual(MODULE.runtime(runtime, root), runtime)

    def test_prepare_rejects_locked_archive_with_mismatched_package_version_before_publish(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            archive = self.fixture(root, package_version='0.3.0-rc.2')
            lock = json.loads((root / 'tools/recovery-runtime/lock.json').read_text(encoding='utf8'))
            locked_archive = lock['archives'][0]
            self.assertEqual(lock['dshVersion'], '0.2.2-rc.1')
            self.assertEqual(locked_archive['sha256'], hashlib.sha256(archive.read_bytes()).hexdigest(),
                             'synthetic archive hash must be valid for the recovery lock')
            output = root / 'recovery-fixture'
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_VERSION_MISMATCH'):
                MODULE.prepare(archive, output, root)
            self.assertFalse(output.exists(), 'wrong package version must be rejected before fixture publication')
            self.assertEqual(list(root.glob('recovery-fixture-*')), [], 'failed staging tree must be cleaned')

    def test_verification_rejects_tree_tampering(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root); output = root / 'fixture'
            MODULE.prepare(archive, output, root)
            (output / 'node_modules/@deepseek-ai/dsh/lib/bin.js').write_text('changed')
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_BYTES_OR_MEMBERS_CHANGED'):
                MODULE.runtime(output, root)

    def test_wrong_archive_hash_does_not_create_output(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root)
            lock = json.loads((root / 'tools/recovery-runtime/lock.json').read_text())
            lock['archives'][0]['sha256'] = 'a' * 64
            (root / 'tools/recovery-runtime/lock.json').write_text(json.dumps(lock))
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_ARCHIVE_HASH'):
                MODULE.prepare(archive, root / 'fixture', root)
            self.assertFalse((root / 'fixture').exists())

    def test_missing_archive_fails_with_restore_instruction(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); self.fixture(root)
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_ARCHIVE_MISSING:.*no download'):
                MODULE.prepare(root / 'absent.bin', root / 'fixture', root)
            self.assertFalse((root / 'fixture').exists())

    def test_main_03_runtime_and_pointer_never_supply_recovery(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); self.fixture(root)
            pointer = root / 'app/build/test-runtimes/current.json'
            pointer.parent.mkdir(parents=True); pointer.write_text('{"raw":"main-0.3.0-rc.2"}')
            with patch.dict(os.environ, {'DSHA_TEST_RUNTIME': 'main-0.3.0-rc.2'}, clear=True):
                with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_RUNTIME_REQUIRED'):
                    MODULE.runtime(root=root)

    def test_matching_version_and_forged_proof_cannot_certify_main_tree(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root); output = root / 'fixture'
            MODULE.prepare(archive, output, root)
            (output / 'extra-main-module.js').write_text('0.3 raw module')
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_BYTES_OR_MEMBERS_CHANGED'):
                MODULE.runtime(output, root)

    def test_capsule_asset_change_invalidates_fixture(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root); output = root / 'fixture'
            MODULE.prepare(archive, output, root)
            (root / 'app/src/main/assets/destructive-policy/index.js').write_text('changed capsule')
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_BYTES_OR_MEMBERS_CHANGED'):
                MODULE.runtime(output, root)

    def test_retained_archive_is_required_even_with_matching_marker(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root); output = root / 'fixture'
            MODULE.prepare(archive, output, root)
            # 只删除本例创建并确认在 TemporaryDirectory 内的归档。
            self.assertEqual(archive.parent, root)
            archive.unlink()
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_ARCHIVE_MISSING'):
                MODULE.runtime(output, root)

    def test_host_runner_keeps_recovery_when_sanitizing_main_environment(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root); output = root / 'runtime'
            MODULE.prepare(archive, output, root)
            args = SimpleNamespace(node='node', toolchain_root=None, playwright=None, browsers_path=None,
                                   jdk=None, recovery_runtime=str(output), flavor='standard', mobile_upstream='unused')
            inputs = HOST.Inputs(args)
            fixture = root / 'host'; fixture.mkdir()
            row = dict(requires=['recovery'], args=[], environment={})
            original = MODULE.runtime
            with patch.object(MODULE, 'runtime', side_effect=lambda selected: original(selected, root)):
                values = inputs.values(fixture, row)
                env = inputs.environment(fixture, row, values)
                self.assertEqual(env['DSHA_TEST_RECOVERY_RUNTIME'], str(output))
                self.assertNotIn('DSHA_TEST_RUNTIME', env)
                self.assertEqual(inputs.finalize(), [])
                (output / 'extra').write_text('changed')
                self.assertEqual(inputs.finalize()[0]['kind'], 'recovery')

    def test_stability_runner_passes_verified_recovery_independently(self):
        calls = []
        def run(*args):
            calls.append(args)
        with patch.dict(os.environ, {'DSHA_TEST_RECOVERY_RUNTIME': '/old-recovery', 'DSHA_TEST_RUNTIME': '/main-03'}, clear=True), \
                patch.object(STABILITY, 'verified_recovery_runtime', return_value=Path('/verified-recovery')) as validate:
            STABILITY.run_recovery_profile_boot(run, 'node', Path('/reports'))
        validate.assert_called_once_with('/old-recovery')
        self.assertEqual(calls, [('recovery-profile-boot', ['node', 'tools/test-recovery-profile-boot.mjs'],
                                 {'DSHA_TEST_RECOVERY_RUNTIME': '/verified-recovery'})])

    def test_stability_runner_prepares_only_pinned_local_archive_and_propagates_failure(self):
        calls = []
        def run(*args):
            calls.append(args)
            raise RuntimeError('RECOVERY_TEST_ARCHIVE_MISSING')
        with patch.dict(os.environ, {'DSHA_TEST_RUNTIME': '/main-03'}, clear=True):
            with self.assertRaisesRegex(RuntimeError, 'RECOVERY_TEST_ARCHIVE_MISSING'):
                STABILITY.run_recovery_profile_boot(run, 'node', Path('/reports'))
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0][0], 'recovery-runtime-fixture')
        self.assertIn(str(STABILITY.ROOT / 'tools/recovery-runtime/archives/recovery-dsh-runtime.bin'),
                      [str(value) for value in calls[0][1]])

    def test_recovery_manifest_does_not_request_formal_raw_or_managed(self):
        rows = {row['path']: row for row in HOST.load_manifest()['tests']}
        for name in ('agent', 'native-consent', 'profile-boot'):
            row = rows['tools/test-recovery-' + name + '.mjs']
            self.assertIn('recovery', row['requires'])
            self.assertTrue({'raw', 'managed', 'native_host', 'current_archive'}.isdisjoint(row['requires']))

    def test_standalone_verify_rejects_main_runtime_before_boot(self):
        env = dict(os.environ, DSHA_TEST_RUNTIME='main-0.3.0-rc.2')
        env.pop('DSHA_TEST_RECOVERY_RUNTIME', None)
        result = subprocess.run([sys.executable, '-B', str(Path(__file__).with_name('recovery_test_runtime.py')), '--verify'],
                                env=env, capture_output=True, text=True, check=False)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('RECOVERY_TEST_RUNTIME_REQUIRED', result.stderr)

    def test_explicit_main_03_tree_without_recovery_proof_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); self.fixture(root)
            main = root / 'main-03'
            (main / 'node_modules/@deepseek-ai/dsh').mkdir(parents=True)
            (main / 'node_modules/@deepseek-ai/dsh/package.json').write_text('{"version":"0.3.0-rc.2"}')
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_PROOF_MISSING'):
                MODULE.runtime(main, root)

    def test_root_symlink_cannot_alias_another_runtime(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root); output = root / 'fixture'
            MODULE.prepare(archive, output, root)
            alias = root / 'alias'; alias.symlink_to(output, target_is_directory=True)
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_ROOT_ALIAS_OR_MISSING'):
                MODULE.runtime(alias, root)

    def test_archive_rejects_traversal_links_and_duplicate_members(self):
        prefix = MODULE.PREFIX
        for name, target, duplicate in (
                (prefix + '../outside', None, False),
                (prefix + 'outside', '../../outside', False),
                (prefix + 'absolute', '/root/.dsh', False),
                (prefix + 'duplicate', None, True)):
            with self.subTest(name=name), io.BytesIO() as buffer:
                with tarfile.open(fileobj=buffer, mode='w:gz') as bundle:
                    for _ in range(2 if duplicate else 1):
                        member = tarfile.TarInfo(name)
                        if target:
                            member.type = tarfile.SYMTYPE; member.linkname = target
                        else:
                            member.size = 1
                        bundle.addfile(member, None if target else io.BytesIO(b'x'))
                buffer.seek(0)
                with tarfile.open(fileobj=buffer, mode='r|gz') as bundle:
                    with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_ARCHIVE_(PATH|LINK|DUPLICATE)'):
                        MODULE.archive_entries(bundle)

    def test_internal_relative_link_chain_is_materialized_and_verified(self):
        prefix = MODULE.PREFIX + '@deepseek-ai/dsh/lib/'
        first = tarfile.TarInfo(prefix + 'alias-one.js'); first.type = tarfile.SYMTYPE; first.linkname = 'target.js'
        second = tarfile.TarInfo(prefix + 'alias-two.js'); second.type = tarfile.SYMTYPE; second.linkname = 'alias-one.js'
        target = tarfile.TarInfo(prefix + 'target.js'); target.size = len(b'pinned recovery module'); target.mode = 0o644
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            archive = self.fixture(root, [(first, None), (second, None), (target, b'pinned recovery module')])
            output = root / 'recovery-fixture'
            runtime = MODULE.prepare(archive, output, root)
            self.assertTrue((runtime / 'node_modules/@deepseek-ai/dsh/lib/alias-two.js').is_symlink())
            self.assertEqual((runtime / 'node_modules/@deepseek-ai/dsh/lib/alias-two.js').read_bytes(),
                             b'pinned recovery module')
            self.assertEqual(MODULE.runtime(runtime, root), runtime)

    def test_link_chain_with_escaping_hop_is_rejected_before_publishing(self):
        prefix = MODULE.PREFIX + '@deepseek-ai/dsh/lib/'
        alias = tarfile.TarInfo(prefix + 'escape-chain.js'); alias.type = tarfile.SYMTYPE; alias.linkname = 'hop.js'
        hop = tarfile.TarInfo(prefix + 'hop.js'); hop.type = tarfile.SYMTYPE; hop.linkname = '../../../../outside.js'
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            archive = self.fixture(root, [(alias, None), (hop, None)])
            output = root / 'recovery-fixture'
            with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_ARCHIVE_LINK'):
                MODULE.prepare(archive, output, root)
            self.assertFalse(output.exists())

    def test_hardlink_and_fifo_archive_members_are_rejected(self):
        prefix = MODULE.PREFIX + '@deepseek-ai/dsh/lib/'
        hardlink = tarfile.TarInfo(prefix + 'hardlink.js')
        hardlink.type = tarfile.LNKTYPE
        hardlink.linkname = prefix + 'target.js'
        fifo = tarfile.TarInfo(prefix + 'pipe')
        fifo.type = tarfile.FIFOTYPE
        for label, member in [('hardlink', hardlink), ('fifo', fifo)]:
            with self.subTest(member=label), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                archive = self.fixture(root, [(member, None)])
                output = root / 'recovery-fixture'
                with self.assertRaisesRegex(ValueError, 'RECOVERY_TEST_ARCHIVE_TYPE'):
                    MODULE.prepare(archive, output, root)
                self.assertFalse(output.exists())

    def test_stability_constructs_dedicated_output_and_injects_recovery_variable(self):
        calls = []
        with patch.dict(os.environ, {'DSHA_TEST_RUNTIME': '/main-03', 'DSHA_TEST_RECOVERY_ARCHIVE': '/old-archive'}, clear=True):
            STABILITY.run_recovery_profile_boot(lambda *args: calls.append(args), 'node', Path('/reports'))
        self.assertEqual(calls[0][0], 'recovery-runtime-fixture')
        self.assertIn(Path('/old-archive'), calls[0][1])
        self.assertEqual(calls[1][2], {'DSHA_TEST_RECOVERY_RUNTIME': '/reports/recovery-runtime'})

    def test_recovery_lock_remains_022_when_formal_version_advances(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); archive = self.fixture(root)
            formal = root / 'tools/dsh-runtime'; formal.mkdir()
            (formal / 'package.json').write_text('{"dependencies":{"@deepseek-ai/dsh":"0.3.0-rc.2"}}')
            before = (root / 'tools/recovery-runtime/lock.json').read_bytes()
            output = MODULE.prepare(archive, root / 'recovery', root)
            self.assertEqual(MODULE.runtime(output, root), output)
            self.assertEqual((root / 'tools/recovery-runtime/lock.json').read_bytes(), before)


if __name__ == '__main__':
    unittest.main()
