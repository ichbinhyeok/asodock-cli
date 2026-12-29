import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewSheet,runSheet} from './sheet.mjs';
import {run} from './cli.mjs';
import {workflow} from './n8n/build.mjs';

const fixture=JSON.parse(readFileSync('examples/sheet-rows.json','utf8'));
const [row]=fixture;
const {evidence,...baseline}=row;
const select={...baseline,request:'recheck',allowPublic:true};
const taken = change=>reviewSheet([{...row,evidence:{...evidence,...change}}]).reviewed[0].asodock;

test('CLI preserves every original field and reports only the distinct, comparable movement', async()=>{
  const args=['sheet','examples/sheet-rows.json'];
  const all=JSON.parse(await run(args));
  const changes=JSON.parse(await run([...args,'--changes-only']));
  assert.deepEqual(all.map(({asodock,...source})=>source),fixture);
  assert.deepEqual(all.map(r=>r.asodock.status),[
    'changed','duplicate-observation','insufficient-depth','source-changed','deferred','unchanged','baseline-added','approval-required'
  ]);
  assert.deepEqual(changes.map(r=>[r.from,r.to,r.positions,r.direction]),[[17,23,6,'down']]);
  assert.equal(all[4].asodock.retryAfterSeconds,45);
  assert.equal(all[4].asodock.lastSuccessAt,row.checkedAt);
  assert.equal(all[4].asodock.lastSuccess.rank,17);
  assert.equal(changes[0].group,undefined);
  assert.deepEqual(reviewSheet(all).changes,[]);
});

test('only a verified later result with matching scope may alert',()=>{
  for(const [override,status] of [
    [{rank:0},'incomplete'],[{rank:51},'incomplete'],[{checkedAt:row.checkedAt},'stale-observation'],
    [{country:'CA'},'scope-mismatch'],[{store:'android'},'scope-mismatch'],[{keyword:'another'},'scope-mismatch'],
    [{id:'42'},'scope-mismatch'],[{observedDepth:60},'depth-changed'],[{language:'es'},'language-changed'],
    [{source:'A second provider'},'source-changed'],[{checkedAt:'2026-02-31T14:00:00Z'},'incomplete'],
    [{rank:null,dataStatus:'outside-observed-range'},'outside-observed-range']
  ]) {
    const result=taken(override);
    assert.equal(result.status,status);
    assert.equal(result.change,null);
    assert.equal(result.lastSuccess.rank,17);
  }
  assert.equal(taken({rank:9}).change.direction,'up');
  const first=reviewSheet([row]).reviewed[0];
  const next=reviewSheet([{...first,evidence:{...evidence,rank:21,checkedAt:'2026-12-29T09:00:00Z'}}]);
  assert.deepEqual(next.changes.map(r=>[r.from,r.to]),[[23,21]]);
  assert.equal(reviewSheet([{...first,country:'KR'}]).reviewed[0].asodock.status,'baseline-mismatch');
  assert.throws(()=>reviewSheet([{...row,asodock:'client field'}]),/Rename/);
});

test('the recorded public n8n reading supplies one baseline without claiming movement', async()=>{
  const result=JSON.parse(await run(['sheet','examples/sheet-observation.json']));
  const [observed]=result;
  assert.equal(result.length,1);
  assert.equal(observed.asodock.status,'baseline-added');
  assert.equal(observed.asodock.lastSuccessAt,'2026-12-29T07:18:45.709Z');
  assert.equal(observed.asodock.lastSuccess.rank,1);
  assert.equal(observed.asodock.lastSuccess.observedDepth,10);
  assert.equal(observed.asodock.change,null);
  const prior={...observed,dataStatus:'failed',rank:3,checkedAt:'2026-12-28T08:00:00Z',
    observedDepth:10,source:'Apple App Store web',language:'en-US'};
  delete prior.asodock;
  assert.equal(reviewSheet([prior]).reviewed[0].asodock.status,'baseline-added');
});

test('public lookup needs two approvals and batches five distinct terms for one app and market',async()=>{
  const input=[{...select,appUrl:select.appUrl+'?secret=discard',notes:'do not send'},select,
    ...[2,3,4,5,6].map(index=>({...select,keyword:'phrase '+index})),{...select,country:'DE'},
    {...select,request:'missing'},{...select,allowPublic:'true'},{...select,appUrl:'https://other.invalid/a'},
    {...select,keyword:'sheet withheld',request:'',rank:null}];
  let calls=0;
  const request = async(url,options)=>{
    calls++;
    assert.equal(url,'https://asodock.com/api/v1/public/ranks');
    assert.equal(options.redirect,'error');
    assert.deepEqual(JSON.parse(options.body),{appUrl:select.appUrl,country:'US',
      keywords:[select.keyword,'phrase 2','phrase 3','phrase 4','phrase 5']});
    return Response.json({id:evidence.id,country:'US',store:'ios',observations:[evidence]});
  };
  const idle=await runSheet(input,{request});
  assert.equal(calls,0);
  assert.equal(idle[0].asodock.status,'approval-required');
  const all=await runSheet(input,{allowPublic:true,request});
  assert.equal(calls,1);
  assert.deepEqual(all.map(r=>r.asodock.status),['changed','duplicate-observation','missing-observation',
    'missing-observation','missing-observation','missing-observation','separate-batch','separate-batch',
    'already-covered','approval-required','invalid-scope','not-selected']);
});

test('missing rows get a first observation and only opt-in links include the phrase',async()=>{
  const first={...select,request:'missing',rank:null,includeLink:true};
  const result=await runSheet([first],{allowPublic:true,request:async()=>Response.json(evidence)});
  assert.equal(result[0].asodock.status,'baseline-added');
  const url=new URL(result[0].asodock.recheckUrl);
  assert.equal(url.searchParams.get('keyword'),select.keyword);
  assert.equal(url.searchParams.get('app'),select.appUrl);
  assert.equal(url.searchParams.get('sample'),'1');
  assert.equal(taken({}).recheckUrl,undefined);
  assert.equal(reviewSheet(result,true).request,null);
});

test('one 429 or network failure preserves the last success without generating an alert',async()=>{
  for (const [request,state,seconds] of [
    [async()=>Response.json({},{status:429,headers:{'retry-after':'37'}}),'rate-limited',37],
    [async()=>{throw Error('offline')},'lookup-unavailable',null]
  ]) {
    let n=0;
    const [r]=await runSheet([select],{allowPublic:true,request:async()=>{n++;return request()}});
    assert.equal(n,1);assert.equal(r.asodock.status,state);assert.equal(r.asodock.retryAfterSeconds,seconds);
    assert.equal(r.asodock.change,null);assert.equal(r.asodock.lastSuccessAt,row.checkedAt);
  }
});

test('n8n import is a reproducible offline workflow with a single constrained POST and no writer',()=>{
  const payload=JSON.parse(readFileSync('n8n/asodock-sheet-review.json','utf8'));
  assert.deepEqual(payload,workflow());
  assert.equal(payload.active,false);
  assert.ok(!payload.nodes.some(node=>node.credentials));
  const code=name=>payload.nodes.find(n=>n.name===name).parameters.jsCode;
  const [post]=payload.nodes.filter(n=>n.type.endsWith('.httpRequest'));
  assert.equal(post.parameters.jsonBody,'={{ $json.request }}');
  assert.equal(post.parameters.url,'https://asodock.com/api/v1/public/ranks');
  assert.equal(post.retryOnFail,false);
  const plan=new Function('$input',code('Plan public lookup'));
  assert.equal(plan({all:()=>[{json:select}]})[0].json.request,null);
  const sample=new Function(code('Offline sample rows'))();
  const [batch]=plan({all:()=>sample});
  const full=new Function('$','$input',code('Reviewed rows'))(()=>({first:()=>batch}),{});
  const changes=new Function('$input',code('Changes only'))({all:()=>full});
  assert.deepEqual(changes.map(r=>r.json),reviewSheet(fixture).changes);
});
