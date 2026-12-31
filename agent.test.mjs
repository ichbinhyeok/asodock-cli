import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {run} from './cli.mjs';
test('checkpoint keeps the public scope and waits before resuming',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'asodock-agent-'));
 const file=join(dir,'prior.json');
 t.after(async()=>{await unlink(file);await rmdir(dir)});
 const url='https://apps.apple.com/kr/app/id12345678',keyword='habit tracker';
 let calls=0;
 const send=async(endpoint,opts)=>{
   calls++;
   assert.equal(endpoint,'https://asodock.com/mcp/public');
   assert.deepEqual(JSON.parse(opts.body).params.arguments,{appUrl:url,country:'KR',...(calls>1?{keyword,continuation:'retry'}:{})});
   return Response.json({jsonrpc:'2.0',id:1,result:{structuredContent:calls===1?
    {status:429,discovery:{candidates:[{keyword,evidence:'Habit Tracker',field:'title'}]},resume:{notBefore:new Date(Date.now()+120000).toISOString()}}:
    {id:'12345678',country:'KR',store:'ios',observations:[{keyword,rank:1,dataStatus:'observed',source:'Apple App Store web',observedDepth:12,checkedAt:new Date().toISOString()}]}}});
 };
 await assert.rejects(run(['start',url],send));
 const prior=JSON.parse(await run(['start',url+'?ref=discard','--allow-public'],send));
 await writeFile(file,JSON.stringify(prior));
 const resume=['resume',file,'--allow-public'];
 await assert.rejects(run(resume,send),/no earlier/);
 assert.equal(calls,1);
 prior.checkpoint.notBefore=new Date(1).toISOString();
 prior.checkpoint.endpoint='https://example.org/';
 await writeFile(file,JSON.stringify(prior));
 assert.equal(JSON.parse(await run(resume,send)).observations[0].rank,1);
 assert.equal(calls,2);
});

test('refuse a crossed observation, a missing outside depth or a changed retry target',async()=>{
 const url='https://apps.apple.com/us/app/id1499198946',keyword='daily planner';
 const row={keyword,rank:null,dataStatus:'outside-observed-range',checkedAt:'2026-12-28T00:00:00Z',observedDepth:12,source:'Apple App Store web'};
 for(const extra of [{observations:[{...row,id:'888888'}]},{observations:[{...row,observedDepth:null}]},
   {resume:{notBefore:'2027-01-01T00:00:00Z',arguments:{appUrl:url,country:'US',keyword:'other',continuation:'retry'}}}]){
   const send=async()=>Response.json({jsonrpc:'2.0',id:1,result:{structuredContent:{
     store:'ios',id:'1499198946',country:'US',observations:[row],discovery:{candidates:[{keyword,evidence:'Daily Planner',field:'title'}]},...extra}}});
   await assert.rejects(run(['start',url,'--allow-public'],send));
 }
});
