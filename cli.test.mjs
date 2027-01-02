import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { run } from './cli.mjs';
const file='examples/private-calendar.json';
const data = JSON.parse(readFileSync(file,'utf8'));
const args = ['compare', data.appUrl+'&token=private','us','private calendar'];
const call = async (response,flags=[])=>run([...args,'--allow-public',...flags], async (url,options) => {
  assert.equal(url,'https://asodock.com/api/v1/public/ranks');
  assert.deepEqual(JSON.parse(options.body), { appUrl:data.appUrl+'&gl=US',country:'US',keywords:['private calendar'],includeProductFit:true });
  return response;
});
const sample = row => ({ ...data, observations:[{ ...data.observations[0], ...row }] });
test('consent required and non-store URLs rejected before sending',async()=>{
  let calls = 0;
  const query = params => run(params,async()=>{calls++});
  await assert.rejects(query(args),/allow-public/);
  await assert.rejects(query(['compare','https://apps.apple.com.evil.invalid/app/id12','US','phrase','--allow-public']),/listing URL/);
  assert.equal(calls,0);
});
test('one public sanitized request carries only the selected scope',async()=>{
  const raw=await call(Response.json(data),['--json']);
  assert.deepEqual(JSON.parse(raw),data);
  const md=await run(['format',file],()=>{throw Error('unexpected call')});
  assert.match(md,/#15/); assert.match(md,/#1 /);assert.match(md,/29 results/);assert.match(md,/saved observation/);
  assert.doesNotMatch(md,/asodock\.com/);
  const url = new URL((await run(['format',file,'--link'])).match(/\]\((https:.+)\)/)[1]);
  assert.equal(url.searchParams.get('keyword'),'private calendar');
  assert.equal(url.searchParams.get('sample'),'1');
});
test('reject scope drift, bad observations, unsupported matches and rate limits',async()=>{
  for (const mismatch of [{...data,country:'GB'},sample({keyword:'other'}),sample({rank:30}),sample({checkedAt:null})]) {
    await assert.rejects(call(Response.json(mismatch)));
  }
  await assert.rejects(call(Response.json({},{status:429,headers:{'Retry-After':'53'}})),/429.*53/);
  const body = await call(Response.json(sample({rank:null,dataStatus:'outside-observed-range',productComparison:null})));
  assert.match(body,/Outside/); assert.match(body,/No same-use/); assert.doesNotMatch(body,/#0/);
});
test('compare only later, same-source app readings',async t=>{
  const root=mkdtempSync(join(tmpdir(),'rank-test-')), next=join(root,'next.json');
  const diff = row => {writeFileSync(next,JSON.stringify(sample(row)));return run(['diff',file,next]);};
  t.after(()=>{unlinkSync(next);rmdirSync(root)});
  const checkedAt='2026-12-29T18:05:00Z';
  await assert.rejects(diff({}),/later/);
  await assert.rejects(diff({checkedAt,source:'iTunes Search'}),/Different/);
  await assert.rejects(diff({checkedAt,observedDepth:99}),/Different/);
  assert.match(await diff({checkedAt,rank:11}),/Up 4/);
  assert.match(await diff({checkedAt,dataStatus:'outside-observed-range',rank:null}),/No numeric change/);
});
test('organic results retain market, search depth and limitation',async()=>{
  const md=await run(['search','ios','US','planner','--allow-public'],async(url,opts)=>{
    assert.ok(url.endsWith('/public/keyword'));
    return Response.json({...JSON.parse(opts.body),source:'App Store web',dataStatus:'observed',observedDepth:8,
      checkedAt:'2026-12-28T14:05:00Z',leaders:[{rank:1,title:'Planner'}]});
  });
  assert.match(md,/#1 Planner/);assert.match(md,/8 results/);assert.match(md,/unverified/);
});

test('archive normalizes the country and returns scoped evidence for protect', async () => {
  const data={ appId:'6443918070', selected:{country:'GB'},
    summary:{source:'Apple App Store native search',through:'2027-01-02T00:00:00Z'}, total:2,
    rows:[{country:'GB',language:'en',keyword:'habit',rank:2,depth:250,checkedAt:'2027-01-01T00:46:14Z'}] };
  const args=['archive','6443918070','gb'];
  const request=async url=>{
    assert.equal(url,'https://asodock.com/api/v1/public/native-keywords?country=GB&appId=6443918070');
    return Response.json(data);
  };
  await assert.rejects(run(args,async()=>assert.fail('No request before approval')), /allow-public/);
  const report=JSON.parse(await run([...args,'--allow-public'],request));
  assert.equal(report.partial,true);
  assert.equal(report.observations[0].observedDepth,250);
  assert.equal(report.observations[0].country,'GB');
  data.rows[0].country='US';
  await assert.rejects(run([...args,'--allow-public'],request),/scoped rank evidence/);
});
