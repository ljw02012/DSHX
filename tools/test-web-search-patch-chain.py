#!/usr/bin/env python3
"""Run Java admission for the exact rc.2 web-search recipe and optional APK."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile

import runtime_stable_patches

ROOT = Path(__file__).resolve().parents[1]
ASSET = 'deepseek-web-search-headers-patch.json'
MODULE = '@deepseek-ai/dsh-web-search-deepseek/lib/index.js'
JAVA = r'''
import com.deepseekharness.app.util.ManagedPatchChain;
import java.io.IOException;
import java.nio.file.*;
import java.util.*;
public final class WebSearchChainFixture {
  static void require(boolean condition,String reason) {if(!condition)throw new AssertionError(reason);}
  static List<ManagedPatchChain.Recipe> chain(Path root) throws Exception {
    var result=new ArrayList<ManagedPatchChain.Recipe>();
    for(int i=0;i<Integer.parseInt(Files.readString(root.resolve("count.txt")));i++) {
      Path entry=root.resolve(Integer.toString(i));var patches=new ArrayList<ManagedPatchChain.Patch>();
      for(int j=0;j<Integer.parseInt(Files.readString(entry.resolve("count.txt")));j++)
        patches.add(new ManagedPatchChain.Patch(Files.readString(entry.resolve(j+"-before.txt")),Files.readString(entry.resolve(j+"-after.txt"))));
      result.add(new ManagedPatchChain.Recipe(Files.readString(entry.resolve("id.txt")),patches,Files.readAllLines(entry.resolve("markers.txt"))));
    }
    return result;
  }
  static void mustFail(String source,List<ManagedPatchChain.Recipe> chain,String canonical,String expected) throws Exception {
    try {ManagedPatchChain.apply(source,chain,()->canonical);throw new AssertionError("invalid chain returned success");}
    catch(IOException error) {require(error.getMessage().contains(expected),"wrong guarded error: "+error);}
  }
  public static void main(String[] args) throws Exception {
    Path root=Path.of(args[0]);var chain=chain(root.resolve("chain"));String expected=Files.readString(root.resolve("expected.js"));
    String official=Files.readString(root.resolve("official.js"));
    require(ManagedPatchChain.apply(official,chain,()->{throw new AssertionError("fresh target unexpectedly restored canonical");}).equals(expected),"fresh module differs");
    require(ManagedPatchChain.apply(expected,chain,()->{throw new AssertionError("current recipe unexpectedly restored canonical");}).equals(expected),"repeat differs");
    System.out.println("PASS_WEB_SEARCH_CHAIN fresh/repeat");
    require(ManagedPatchChain.apply("unknown target source",chain,()->expected).equals(expected),"managed canonical recovery differs");
    mustFail("unknown target source",chain,null,"PATCH_CANONICAL_MISSING");
    mustFail("unknown target source",chain,"invalid canonical","PATCH_CHAIN_MISMATCH");
    System.out.println("PASS_WEB_SEARCH_CHAIN guarded canonical recovery and fail-closed errors");
    if(Files.exists(root.resolve("apk.js"))) {
      String exact=Files.readString(root.resolve("apk.js"));require(exact.equals(expected),"APK module differs from expected");
      require(ManagedPatchChain.apply(exact,chain,()->{throw new AssertionError("exact APK restore");}).equals(expected),"exact APK repeat differs");
      System.out.println("PASS_WEB_SEARCH_CHAIN exact APK/repeat");
    }
  }
}
'''


def sha(data):
    return hashlib.sha256(data).hexdigest()


def module_from_apk(apk):
    with zipfile.ZipFile(apk) as package:
        with tarfile.open(fileobj=io.BytesIO(package.read('assets/dsh-runtime.bin')), mode='r:*') as runtime:
            matches = [row for row in runtime.getmembers() if row.isfile() and row.name.endswith('/node_modules/' + MODULE)]
            assert len(matches) == 1, 'APK_SEARCH_MODULE_UNIQUENESS'
            return runtime.extractfile(matches[0]).read()


def load_module_chain(assets, version):
    registry = json.loads((assets / 'runtime-patches.json').read_text(encoding='utf8'))
    assert registry.get('schema') == 1, 'STABLE_PATCH_REGISTRY_SCHEMA'
    chain = []
    for row in registry['active']:
        name = row['asset']
        recipe = json.loads((assets / name).read_text(encoding='utf8'))
        module = row.get('module', recipe.get('module'))
        if module != MODULE:
            continue
        assert recipe.get('dshVersion') == version, 'STABLE_PATCH_VERSION: ' + name
        patches = runtime_stable_patches.PatchSequence()
        for item in recipe.get('previousPatches', []):
            patches.previous.append((item['before'], item['after']))
        for item in recipe['patches']:
            after = item['after']
            if 'prependAsset' in item:
                after = (assets / item['prependAsset']).read_text(encoding='utf8') + '\n' + after
            patches.append((item['before'], after))
        markers = row.get('markers', [])
        assert isinstance(markers, list) and all(isinstance(value, str) and value for value in markers)
        chain.append((name, patches, markers))
    assert chain, 'WEB_SEARCH_RECIPE_MUST_BE_REGISTERED'
    return chain


def write_chain(folder, chain):
    folder.mkdir()
    (folder / 'count.txt').write_bytes(str(len(chain)).encode())
    for index, (name, patches, markers) in enumerate(chain):
        target = folder / str(index)
        target.mkdir()
        (target / 'id.txt').write_bytes(name.encode())
        (target / 'count.txt').write_bytes(str(len(patches)).encode())
        (target / 'markers.txt').write_bytes('\n'.join(markers).encode())
        for number, (before, after) in enumerate(patches):
            (target / (str(number) + '-before.txt')).write_bytes(before.encode())
            (target / (str(number) + '-after.txt')).write_bytes(after.encode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--modules', type=Path, help='exact target node_modules directory')
    parser.add_argument('--jdk', type=Path)
    parser.add_argument('--apk', type=Path, help='optional exact APK to inspect read-only')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if sys.flags.optimize:
        raise RuntimeError('TEST_ASSERTIONS_REQUIRE_UNOPTIMIZED_PYTHON')
    source = ROOT
    assets = source / 'app/src/main/assets'
    version = json.loads((source / 'tools/dsh-runtime/package.json').read_text(encoding='utf8'))['dependencies']['@deepseek-ai/dsh']
    modules = args.modules
    if modules is None:
        pointer = source / 'app/build/test-runtimes/current.json'
        if not pointer.is_file():
            raise RuntimeError('TARGET_NODE_MODULES_REQUIRED: pass --modules')
        modules = Path(json.loads(pointer.read_text(encoding='utf8'))['raw']) / 'node_modules'
    modules = modules.resolve()
    canonical = (modules / MODULE).read_bytes()
    recipe = json.loads((assets / ASSET).read_text(encoding='utf8'))
    package = json.loads((modules / '@deepseek-ai/dsh-web-search-deepseek/package.json').read_text(encoding='utf8'))
    lock = json.loads((source / 'tools/dsh-runtime/package-lock.json').read_text(encoding='utf8'))
    assert package['version'] == version == recipe['dshVersion'], 'TARGET_WEB_SEARCH_PACKAGE_VERSION'
    assert recipe['sourceSha256'] == sha(canonical), 'LOCKED_SEARCH_MODULE_IDENTITY'
    assert recipe['packageIntegrity'] == lock['packages']['node_modules/' + package['name']]['integrity'], 'LOCKED_SEARCH_PACKAGE_INTEGRITY'
    chain = load_module_chain(assets, version)
    for name, _, _ in chain:
        current = json.loads((assets / name).read_text(encoding='utf8'))
        assert current['sourceSha256'] == sha(canonical), 'UNKNOWN_CANONICAL_UPSTREAM_BYTES: ' + name
    expected = runtime_stable_patches.apply(canonical, chain)
    assert sha(expected) == recipe['patchedSha256'], 'FINAL_SEARCH_MODULE_IDENTITY'
    output = args.output or source / 'app/build'
    output.mkdir(parents=True, exist_ok=True)
    owned = Path(tempfile.mkdtemp(prefix='web-search-java-chain-', dir=output))
    for name, data in [('official.js', canonical), ('expected.js', expected)]:
        (owned / name).write_bytes(data)
    if args.apk:
        (owned / 'apk.js').write_bytes(module_from_apk(args.apk))
    write_chain(owned / 'chain', chain)
    (owned / 'WebSearchChainFixture.java').write_bytes(JAVA.encode())
    jdk = args.jdk or (Path(os.environ['JAVA_HOME']) if os.environ.get('JAVA_HOME') else None)
    suffix = '.exe' if os.name == 'nt' else ''
    javac = str(jdk / 'bin' / ('javac' + suffix)) if jdk else shutil.which('javac')
    java = str(jdk / 'bin' / ('java' + suffix)) if jdk else shutil.which('java')
    assert javac and java, 'JDK17_REQUIRED'
    production = source / 'app/src/main/java/com/deepseekharness/app/util'
    classes = owned / 'classes'
    classes.mkdir()
    command = [javac, '-encoding', 'UTF-8', '--release', '17', '-d', str(classes), str(production / 'ManagedPatchChain.java'), str(production / 'ExactTextPatch.java'), str(source / 'tools/fixtures/documents-parent/com/deepseekharness/app/util/UiText.java'), str(owned / 'WebSearchChainFixture.java')]
    compiled = subprocess.run(command, capture_output=True, timeout=60)
    (owned / 'compile.log').write_bytes(compiled.stdout + compiled.stderr)
    assert compiled.returncode == 0, 'JAVA_COMPILE_FAILED: ' + str(owned)
    ran = subprocess.run([java, '-cp', str(classes), 'WebSearchChainFixture', str(owned)], capture_output=True, timeout=60)
    (owned / 'java.log').write_bytes(ran.stdout + ran.stderr)
    result = dict(status='PASS' if ran.returncode == 0 else 'FAIL', exitCode=ran.returncode, module=MODULE,
                  sourceSha256=sha(canonical), patchedSha256=sha(expected), recipes=[name for name, _, _ in chain],
                  apkSha256=sha(args.apk.read_bytes()) if args.apk else None,
                  historicalInput='target rc.2 source only; no old APK supplied' if not args.apk else 'target rc.2 source plus exact supplied APK module',
                  productionAlgorithmSha256={name:sha((production / name).read_bytes()) for name in ['ManagedPatchChain.java','ExactTextPatch.java']},
                  deviceValidation=False, output=str(owned))
    (owned / 'result.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf8')
    print(json.dumps(result))
    if ran.returncode:
        print((ran.stdout + ran.stderr).decode('utf8', errors='replace'), file=sys.stderr)
        raise SystemExit(ran.returncode)


if __name__ == '__main__':
    main()
