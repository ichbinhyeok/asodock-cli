import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync,execFileSync } from 'node:child_process';
import { mkdtempSync,writeFileSync,readFileSync,mkdirSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { run } from './cli.mjs';
const base=['examples/before.json','examples/after.json','examples/scope.json','--evidence','examples/daily-planner.json'];
const saved=JSON.parse(readFileSync(base[4]));
const sandbox=mkdtempSync(join(tmpdir(),'release-review-'));
const json=(name,data)=>{const p=join(sandbox,name);writeFileSync(p,JSON.stringify(data));return p};
const start=(args,cwd)=>spawnSync(process.execPath,[resolve('cli.mjs'),'protect',...args],{cwd,encoding:'utf8'});
test('saved review keeps date and rank without revealing drafts or calling the network',async()=>{
 let requests=0;
 const report=await run(['protect',...base],()=>{requests++});
 assert.equal(requests,0);
 assert(!report.includes('Organizer'));
 assert.deepEqual(JSON.parse(report).checks[0].missingTokens,['planner']);
 const p=start(base);assert.equal(p.status,1);
 const row=JSON.parse(p.stdout).checks[0];
 assert.equal(row.rank,1);assert.equal(row.checkedAt,saved.observations[0].checkedAt);
});
test('a moved term is covered, partial matches are not',()=>{
 for(const word of ['planner','planners']){
  const p=start([base[0],json('draft.json',{title:'Tasks',subtitle:'Daily',keywordField:word}),...base.slice(2)]);
  assert.equal(p.status,word==='planner'?0:1);
 }
});
test('missing, duplicate and mismatched records cannot produce a position',()=>{
 const row=saved.observations[0];
 for(const observations of [[],[row,row],[{...row,country:'KR'}],[{...row,rank:100}],[{...row,checkedAt:''}]]){
   const p=start([...base.slice(0,4),json('evidence.json',{...saved,observations})]);
   assert.equal(p.status,2);
   assert.equal(JSON.parse(p.stdout).checks[0].rank,null);
 }
 assert.equal(start(base.slice(0,3)).status,2);
 assert.equal(start([...base,'--allow-public']).status,2);
});
test('Fastlane reads only committed metadata and handles default title fallback',()=>{
 const cwd=mkdtempSync(join(tmpdir(),'release-git-'));
 const git=(...args)=>execFileSync('git',['-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false',...args],{cwd,encoding:'utf8'}).trim();
 git('init','--quiet');
 const root=join(cwd,'fastlane','metadata');
 for(const locale of ['en-US','default'])mkdirSync(join(root,locale),{recursive:true});
 writeFileSync(join(root,'default','name.txt'),'Tasks');
 writeFileSync(join(root,'en-US','keywords.txt'),'todo');
 const snap=v=>{writeFileSync(join(root,'en-US','subtitle.txt'),v);git('add','fastlane');git('commit','-qm',v);return git('rev-parse','HEAD')};
 const before=snap('Daily Planner'),after=snap('Daily Organizer');
 writeFileSync(join(root,'en-US','subtitle.txt'),'Daily Planner');
 const compare=(a,b)=>start([a,b,resolve(base[2]),'--evidence',resolve(base[4]),'--fastlane'],cwd);
 assert.equal(compare(before,after).status,1);
 assert.equal(compare(after,before).status,0);
 assert.equal(compare('HEAD',after).status,2);
});
