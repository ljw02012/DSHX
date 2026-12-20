#!/usr/bin/env python3
"""Generate the hash-locked rc.2 user-only skill approval recipe."""
import argparse
import hashlib
import json
from pathlib import Path
from source_text import matches_text, write_text

ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.3.0-rc.4'
MODULE = '@deepseek-ai/dsh-tool-skill/lib/index.js'
SOURCE_SHA = 'd02a38de65d5837d46355a10297bca080f0bd647e1de4c090c0a457a87730c41'
ASSET = 'user-only-skill-approval-patch.json'


def generate(modules):
    path = Path(modules) / MODULE
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCE_SHA:
        raise ValueError('USER_SKILL_OFFICIAL_SOURCE_CHANGED')
    lock = json.loads((ROOT / 'tools/dsh-runtime/package-lock.json').read_text(encoding='utf8'))
    package = json.loads((path.parent.parent / 'package.json').read_text(encoding='utf8'))
    locked = lock['packages']['node_modules/' + package['name']]
    if package['version'] != VERSION or locked['version'] != VERSION:
        raise ValueError('USER_SKILL_PACKAGE_VERSION_CHANGED')
    source = raw.decode('utf8')
    patches = []

    def patch(before, after):
        nonlocal source
        if source.count(before) != 1 or before == after:
            raise ValueError('USER_SKILL_ANCHOR_CHANGED: ' + before[:100])
        patches.append(dict(before=before, after=after))
        source = source.replace(before, after, 1)

    patch('''function catalogSourceEntries(skills, descriptionMaxLength) {
\treturn skills.map((skill) => ({
\t\tname: skill.name,
\t\tdescription: catalogDescription(skill.description, descriptionMaxLength)
\t}));
}''', '''function catalogSourceEntries(skills, descriptionMaxLength) {
\t// DSHA_USER_ONLY_SKILL_APPROVAL_V1: durable catalog records retain approval state.
\treturn skills.map((skill) => ({
\t\tname: skill.name,
\t\tdescription: catalogDescription(skill.description, descriptionMaxLength),
\t\t...isModelInvocable(skill) ? {} : { requiresApproval: true }
\t}));
}''')
    patch('''\t\t\tconst summary = (await ctx.skills.list(lookup)).find((skill) => skill.name === args.name && usable(lookup, skill));
\t\t\tif (!summary || excludedSkills.has(args.name)) throw new SkillError(`skill "${args.name}" is unknown or no longer available`, "SKILL_NOT_FOUND");
\t\t\tif (!isModelInvocable(summary)) throw new SkillError(`skill "${args.name}" is not available for model invocation`, "SKILL_NOT_MODEL_INVOCABLE");
\t\t\tconst skill = await ctx.skills.get(args.name, lookup);
\t\t\tif (!skill || !usable(lookup, skill)) throw new SkillError(`skill "${args.name}" is unknown or no longer available`, "SKILL_NOT_FOUND");
\t\t\tif (!isModelInvocable(skill)) throw new SkillError(`skill "${args.name}" is not available for model invocation`, "SKILL_NOT_MODEL_INVOCABLE");''', '''\t\t\tconst summary = (await ctx.skills.list(lookup)).find((skill) => skill.name === args.name && usable(lookup, skill));
\t\t\tif (!summary || excludedSkills.has(args.name)) throw new SkillError(`skill "${args.name}" is unknown or no longer available`, "SKILL_NOT_FOUND");
\t\t\tlet approvalAsked = false;
\t\t\tif (!isModelInvocable(summary)) {
\t\t\t\tif (!isUserInvocable(summary)) throw new SkillError(`skill "${args.name}" is not available for model invocation`, "SKILL_NOT_MODEL_INVOCABLE");
\t\t\t\tconst approval = ctx.get("approval");
\t\t\t\tif (exec.agent === void 0 || typeof approval?.request !== "function") throw new SkillError(`skill "${args.name}" requires user approval, but no approval channel is available`, "SKILL_NOT_MODEL_INVOCABLE");
\t\t\t\tlet outcome;
\t\t\t\ttry {
\t\t\t\t\toutcome = await approval.request({
\t\t\t\t\t\tagent: exec.agent,
\t\t\t\t\t\ttoolName: exec.name,
\t\t\t\t\t\tcallId: exec.callId,
\t\t\t\t\t\treason: `load user-only skill "${args.name}"`,
\t\t\t\t\t\tdisplayReason: {
\t\t\t\t\t\t\tzh: `是否允许模型在本次调用中加载仅限用户调用的技能“${args.name}”？`,
\t\t\t\t\t\t\ten: `Allow the model to load user-only skill "${args.name}" for this call?`
\t\t\t\t\t\t},
\t\t\t\t\t\tsignal: exec.signal
\t\t\t\t\t});
\t\t\t\t} catch {
\t\t\t\t\tthrow new SkillError(`approval failed for user-only skill "${args.name}"`, "SKILL_NOT_MODEL_INVOCABLE");
\t\t\t\t}
\t\t\t\tif (outcome !== "allowed-once") {
\t\t\t\t\tconst reason = outcome === "rejected" ? "user rejected" : outcome === "cancelled" ? "approval cancelled" : "approval unavailable";
\t\t\t\t\tthrow new SkillError(`user-only skill "${args.name}" was not loaded because ${reason}`, "SKILL_NOT_MODEL_INVOCABLE");
\t\t\t\t}
\t\t\t\tapprovalAsked = true;
\t\t\t}
\t\t\tconst skill = await ctx.skills.get(args.name, lookup);
\t\t\tif (!skill || !usable(lookup, skill)) throw new SkillError(`skill "${args.name}" is unknown or no longer available`, "SKILL_NOT_FOUND");
\t\t\tif (!isModelInvocable(skill) && !approvalAsked) throw new SkillError(`skill "${args.name}" invocation policy changed; refusing to load it`, "SKILL_NOT_MODEL_INVOCABLE");
\t\t\tif (!isModelInvocable(skill) && !isUserInvocable(skill)) throw new SkillError(`skill "${args.name}" is not available for model invocation`, "SKILL_NOT_MODEL_INVOCABLE");''')
    patch('''\t\tconst skills = snapshot.skills.filter((skill) => isModelInvocable(skill) && !excludedSkills.has(skill.name) && usable(lookup, skill));''', '''\t\tconst skills = snapshot.skills.filter((skill) => (isModelInvocable(skill) || isUserInvocable(skill)) && !excludedSkills.has(skill.name) && usable(lookup, skill));''')
    patch('''function renderCatalogEntries(entries) {
\treturn entries.map((entry) => `- \\`${entry.name}\\`: ${escapeText(entry.description)}`);
}''', '''function renderCatalogEntries(entries) {
\treturn entries.map((entry) => `- \\`${entry.name}\\`: ${escapeText(entry.description)}${entry.requiresApproval === true ? " [approval required]" : ""}`);
}''')
    patch('''\tconst canonical = entries.map((entry) => JSON.stringify([entry.name, entry.description])).join("\\n");''', '''\tconst canonical = entries.map((entry) => JSON.stringify([entry.name, entry.description, entry.requiresApproval === true])).join("\\n");''')
    patch('''\t\tconst { name, description } = entry;
\t\tif (typeof name !== "string" || name === "" || typeof description !== "string") return void 0;
\t\treadable.push({
\t\t\tname,
\t\t\tdescription
\t\t});''', '''\t\tconst { name, description } = entry;
\t\tif (typeof name !== "string" || name === "" || typeof description !== "string"
\t\t\t|| entry.requiresApproval !== void 0 && typeof entry.requiresApproval !== "boolean") return void 0;
\t\treadable.push({
\t\t\tname,
\t\t\tdescription,
\t\t\trequiresApproval: entry.requiresApproval === true
\t\t});''')
    recipe = dict(version=1, dshVersion=VERSION, module=MODULE, sourceSha256=SOURCE_SHA,
                  packageIntegrity=locked['integrity'], patchedSha256=hashlib.sha256(source.encode('utf8')).hexdigest(),
                  purpose='Show user-only skills in the durable catalog and require explicit one-call approval before model-triggered loading.',
                  patches=patches)
    return json.dumps(recipe, ensure_ascii=False, indent=2) + '\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--modules', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    modules = args.modules
    if modules is None:
        pointer = json.loads((ROOT / 'app/build/test-runtimes/current.json').read_text(encoding='utf8'))
        modules = Path(pointer['raw']) / 'node_modules'
    expected = generate(modules)
    target = ROOT / 'app/src/main/assets' / ASSET
    if args.check:
        if not matches_text(target, expected):
            raise ValueError('USER_SKILL_PATCH_STALE')
    else:
        write_text(target, expected, encoding='utf8')
    print('PASS locked user-only skill approval patch ' + ('matches generated source' if args.check else 'generated'))


if __name__ == '__main__':
    main()
