import test from 'node:test';
import assert from 'node:assert/strict';
import {localize} from './localize.mjs';
import {run} from './cli.mjs';

const input={store:'ios',appId:'10000',baseCountry:'US',country:'JP',topic:'daily planner',localKeyword:'一日の予定',confirmPublic:true};
function response(opts,change={}){
  const {store,country,keyword}=JSON.parse(opts.body).params.arguments;
  const local=keyword===input.localKeyword;
  const leaders=Array.from({length:10},(_,i)=>({id:String(10000+i+(local?1:0)),rank:i+1,title:'Same name'}));
  return Response.json({jsonrpc:'2.0',id:1,result:{structuredContent:{
    store,country,keyword,source:'Apple App Store web',basis:'memory-cache',
    searchUrl:'https://apps.apple.com/'+country.toLowerCase()+'/iphone/search?'+new URLSearchParams({term:keyword}),
    checkedAt:'2026-12-29T03:00:00.000Z',observedDepth:10,leaders,dataStatus:'observed',...change}}});
}

test('three approvals bound to one exact scope, local ID matching and language separation',async()=>{
  const calls=[];
  const data=await localize(input,async(url,options)=>{
    assert.equal(url,'https://asodock.com/mcp/public');
    calls.push(JSON.parse(options.body).params.arguments);
    return response(options);
  });
  assert.deepEqual(calls,[['US','daily planner'],['JP','daily planner'],['JP','一日の予定']].map(([country,keyword])=>({country,keyword,store:'ios',resultLimit:30})));
  assert.deepEqual(data.observations.map(row=>row.rank),[1,1,null]);
  assert.equal(data.observations[2].status,'outside-observed-range');
  assert.equal(data.markets.sharedTopTen,10);
  assert.equal(data.phrases.sharedTopTen,9);
  assert.equal(data.phrases.newCompetitors[0].id,'10010');
  const md=await run(['localize','ios','10000','US','JP','daily planner','一日の予定','--allow-public'],async(url,options)=>response(options));
  assert.match(md,/9 shared top-ten IDs/);
  assert.match(md,/10010 #10/);
  assert.match(md,/memory-cache/);
});
test('invalid scope and absent approval prevent all requests',async()=>{
  let calls=0;
  for(const patch of [{confirmPublic:false},{country:'US'},{topic:'x\ny'},{appId:'org.example'},{localKeyword:'daily planner'}])
    await assert.rejects(localize({...input,...patch},()=>calls++));
  await assert.rejects(run(['localize','ios','10000','US','JP','a','b'],()=>calls++),/allow-public/);
  assert.equal(calls,0);
});
test('shallow, empty, duplicate and failed results never invent a top ten',async()=>{
  const leader={id:'10000',rank:1,title:'Example'};
  for(const [patch,status] of [
    [{observedDepth:1,leaders:[leader]},'observed'],
    [{observedDepth:0,leaders:[]},'empty'],
    [{leaders:[leader,{...leader,rank:2}]},'unverified'],
    [{source:'iTunes Search'},'unverified'],
    [{country:'CA'},'scope-mismatch'],
    [{dataStatus:'failed'},'unverified']
  ]){
    let n=0;
    const result=await localize(input,(url,opts)=>response(opts,++n===2?patch:{}));
    const row=result.observations[1];
    assert.equal(row.status,status);
    assert.equal(row.rank,status==='observed'?1:null);
    assert.equal(result.phrases.sharedTopTen,null);
    assert.equal(result.markets.sharedTopTen,null);
  }
});
test('respect throttling, preserve a successful first observation and expose timeout',async()=>{
  let n=0;
  const result=await localize(input,(url,opts)=>++n===1?response(opts):new Response('',{status:429,headers:{'retry-after':'42'}}));
  assert.equal(n,2);
  assert.equal(result.observations[1].retryAfterSeconds,42);
  assert.deepEqual(result.observations.map(x=>x.status),['observed','limited','paused-after-limit']);
  const timeout=await localize(input,()=>{throw new DOMException('Timeout','TimeoutError')});
  assert.equal(timeout.observations[0].status,'timeout');
});
