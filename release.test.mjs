import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { table, coverage, inspect, release } from './release.mjs';
import { run } from './cli.mjs';
const fixture = file => readFileSync('examples/'+file,'utf8');
const scope = JSON.parse(fixture('applyra.json'));
const rows = table(fixture('applyra.csv'));
const plan = JSON.parse(fixture('asc-diff.json'));

test('synthetic offline examples keep external positions separate from both public stores', async()=>{
  for (const kind of ['astro','applyra']) {
    const result = JSON.parse(await run(['release','sample',kind],()=>assert.fail('unexpected lookup')));
    assert.equal(result.synthetic,true);
    assert.equal(result.targetScope.store,kind==='astro'?'android':'ios');
    assert.equal(result.observations[0].rank,null);
    assert.equal(result.observations[1].external[0].rank,null);
    assert.equal(result.observations[0].external[0].reportedRank,kind==='astro'?34:1);
    if (kind==='applyra') {
      assert.equal(result.asc,'verified-keyword-diff');
      assert.equal(result.excluded,1);
      assert.equal(result.observations[0].coverage,'lost');
    }
    await assert.rejects(release(['sample',kind,'--allow-public']));
  }
});

test('UTF-8, reordered TSV, duplicates, quoted commas, newlines, multilingual phrases and invalid inputs', async()=>{
  const input = '\uFEFFMarket\tphrase\tNote\tcurrent rank\r\nUS\t"계획, ""일정"""\t"line\nbreak"\t77\r\n';
  const data = table(input,'\t');
  assert.equal(data[0].keyword,'계획, "일정"');
  const local = {...scope,protectedKeywords:[data[0].keyword]};
  const result = await inspect([...data,...data],local);
  assert.equal(result.duplicates,1);
  assert.equal(result.observations[0].external[0].rank,null);
  for (const bad of ['keyword\n"unclosed','keyword,phrase\n1,2','keyword,rank\n1','other\ntext','keyword\n"ok"oops','keyword\n\0']) {
    assert.throws(()=>table(bad));
  }
  for (const bad of ['+1','=bad','@bad','-bad','\tbad','x\nbad']) {
    await assert.rejects(inspect([{keyword:bad}],{...scope,protectedKeywords:[bad]}));
  }
  for (const bad of [{store:'android'},{appId:'9999999'},{country:'CA'},{language:'es'},{version:'old'}]) {
    await assert.rejects(inspect(rows,{...scope,...bad}));
  }
});

test('ASC guards stale, unscoped and already applied plans and never follows file names from JSON', async()=>{
  for (const bad of [{appId:'111111'},{version:'2'},{dryRun:false},{applied:true},{updates:[]},
    ...[{locale:'fr'},{to:'wrong'},{from:'wrong'},{version:'1.2.4'},{scope:'info'}].map(fields=>({updates:[{...plan.updates[0],...fields}]}))]) {
    await assert.rejects(inspect(rows,scope,{plan:{...plan,...bad}}));
  }
  assert.equal((await inspect(rows,scope,{plan:{...plan,dir:'NEVER_READ'}})).asc,'verified-keyword-diff');
  await assert.rejects(inspect(rows,{...scope,before:null},{plan}));
  const skipped = await inspect(rows,{...scope,after:{...scope.before,whatsNew:'changed'}});
  assert.equal(skipped.observations[0].coverage,'skipped');
});
test('differentiate a moved phrase, words retained, true loss, absent or unknown and Android short text',()=>{
  const ios = {title:'Daily Planner',subtitle:'',keywordField:''};
  const check = next=>coverage('ios',ios,next,'daily planner');
  assert.equal(check(ios),'exact');
  assert.equal(check({...ios,title:'',subtitle:'Daily planner'}),'moved');
  assert.equal(check({...ios,title:'',keywordField:'daily,planner'}),'words');
  assert.equal(check({...ios,title:'Daily'}),'lost');
  assert.equal(check({title:'Daily'}),'unknown');
  assert.equal(coverage('ios',ios,ios,'budget'),'absent');
  assert.equal(coverage('android',{title:'a',shortDescription:'계획 앱'},{title:'a',shortDescription:'계획'},'계획 앱'),'lost');
  assert.equal(coverage('android',{title:'a',shortDescription:'家計簿'},{title:'a',shortDescription:''},'家計簿'),'unknown');
});

test('single approved batch shares only chosen public fields and preserves the shallow search boundary',async()=>{
  const one = {...scope,allowPublic:true,protectedKeywords:['daily planner']};
  const evidence = [{...rows[0],rank:'77'}];
  let calls = 0;
  let body;
  const request = async(url,init)=>{
    calls++;
    body={url,...JSON.parse(init.body)};
    return Response.json({id:one.appId,store:'ios',country:'US',observations:[{keyword:'daily planner',
      source:'Apple App Store web',checkedAt:'2026-12-30T12:00:00Z',language:'en-US',observedDepth:12,
      dataStatus:'outside-observed-range',rank:null}]});
  };
  await inspect(evidence,one,{request});
  await assert.rejects(inspect(rows,scope,{allowPublic:true,request}));
  assert.equal(calls,0);
  const result = await inspect(evidence,one,{allowPublic:true,request});
  assert.equal(calls,1);
  assert.deepEqual(body,{url:'https://asodock.com/api/v1/public/ranks',country:'US',appUrl:'https://apps.apple.com/us/app/id123456789',keywords:['daily planner']});
  assert.equal(result.observations[0].rank,null);
  assert.equal(result.observations[0].insufficientDepth,true);
  const deferred = await inspect(evidence,one,{allowPublic:true,request:async()=>new Response('{}',{status:429,headers:{'Retry-After':'30'}})});
  assert.ok(Date.parse(deferred.resume.notBefore)>Date.now());
  assert.equal(deferred.observations[0].dataStatus,'rate-limited');
});

test('Fastlane locale directories are explicit, all files are read without mutation', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ASO 검토 '));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const {before,after,...config}=scope;
  const file=join(dir,'scope.json');
  writeFileSync(file,JSON.stringify(config));
  const paths = [before,after].map((m,i)=>{
    const path=join(dir,String(i),'en-US');
    mkdirSync(path,{recursive:true});
    for(const [f,v] of Object.entries({name:m.title,subtitle:m.subtitle,keywords:m.keywordField}))writeFileSync(join(path,f+'.txt'),v);
    return path;
  });
  const result=await release(['examples/applyra.csv',file,'--fastlane',...paths]);
  assert.equal(result.observations[0].coverage,'lost');
  assert.equal(readFileSync(join(paths[1],'keywords.txt'),'utf8'),after.keywordField);
});
