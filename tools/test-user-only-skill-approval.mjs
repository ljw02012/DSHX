// Static source admission for the rc.2 user-only skill approval recipe.
// The selected reference tree omits dsh-skill, so this does not claim runtime approval execution.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const root=path.resolve(import.meta.dirname,'..');
const modules=path.resolve(process.env.DSHA_TEST_MODULES||path.join(process.env.DSHA_TEST_RUNTIME||path.join(root,'app/build/upgrade030-reference'),'node_modules'));
const moduleName='@deepseek-ai/dsh-tool-skill/lib/index.js';
const packageRoot=path.join(modules,'@deepseek-ai/dsh-tool-skill');
const recipeName='user-only-skill-approval-patch.json';
const recipePath=path.join(root,'app/src/main/assets',recipeName);
const recipe=JSON.parse(fs.readFileSync(recipePath,'utf8'));
const packageJson=JSON.parse(fs.readFileSync(path.join(packageRoot,'package.json'),'utf8'));
const canonical=fs.readFileSync(path.join(packageRoot,'lib/index.js'),'utf8');
const lock=JSON.parse(fs.readFileSync(path.join(root,'tools/dsh-runtime/package-lock.json'),'utf8'));
const registry=JSON.parse(fs.readFileSync(path.join(root,'app/src/main/assets/runtime-patches.json'),'utf8'));
const sha=value=>createHash('sha256').update(value).digest('hex');
const version=JSON.parse(fs.readFileSync(path.join(root,'tools/dsh-runtime/package.json'),'utf8')).dependencies['@deepseek-ai/dsh'];
assert.equal(packageJson.version,version);assert.equal(recipe.dshVersion,version);assert.equal(recipe.module,moduleName);
assert.equal(sha(canonical),recipe.sourceSha256);assert.equal(recipe.packageIntegrity,lock.packages['node_modules/'+packageJson.name].integrity);
const registration=registry.active.find(row=>row.asset===recipeName);
assert.ok(registration,'user-only skill recipe must be active');assert.deepEqual(registration.markers,['DSHA_USER_ONLY_SKILL_APPROVAL_V1']);
let patched=canonical;
for(const {before,after} of recipe.patches){assert.equal(patched.split(before).length,2,'recipe anchor must be unique');assert.notEqual(before,after);patched=patched.replace(before,()=>after);}
assert.equal(sha(patched),recipe.patchedSha256);
assert.match(patched,/approval\.request\(\{/);
assert.match(patched,/toolName: exec\.name/);
assert.match(patched,/callId: exec\.callId/);
assert.match(patched,/outcome !== "allowed-once"/);
assert.match(patched,/if \(!isModelInvocable\(skill\) && !approvalAsked\)/);
assert.match(patched,/isModelInvocable\(skill\) \|\| isUserInvocable\(skill\)/);
assert.match(patched,/requiresApproval === true \? " \[approval required\]"/);
const syntax=spawnSync(process.execPath,['--check','--input-type=module'],{input:patched,encoding:'utf8',windowsHide:true});
assert.equal(syntax.status,0,syntax.stderr);
const check=spawnSync(process.env.DSHA_PYTHON||'python3',['-B','tools/prepare-user-only-skill-approval-patch.py','--modules',modules,'--check'],{cwd:root,encoding:'utf8',windowsHide:true,timeout:30000});
assert.equal(check.status,0,check.stderr);assert.match(check.stdout,/matches generated source/);
const dependencyPresent=fs.existsSync(path.join(modules,'@deepseek-ai/dsh-skill/package.json'));
console.log(JSON.stringify({status:'PASS',module:moduleName,sourceSha256:recipe.sourceSha256,patchedSha256:sha(patched),recipeSha256:sha(fs.readFileSync(recipePath)),approvalFlow:'source-structure verified; allowed-once required; post-approval policy revalidated',runtimeExecution:dependencyPresent?'not run by this static gate':'unavailable: target dsh-skill package absent from reference node_modules',deviceValidation:false}));
