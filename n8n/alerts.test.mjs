import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const {nodes,active} = JSON.parse(load('rank-alerts.json'));
const node = name => nodes.find(n=>n.name===name);
// Only execute the checked-in workflow's local transforms. No connector or transport runs.
const code = name => node(name).parameters.jsCode;
const plan = Function(code('Prepare requests').split('const settings=$')[0]+'\nreturn plan;')();
const receive = Function(code('Review observations').split('const jobs=$')[0]+'\nreturn receive;')();
const alert = Function(code('Only reserved alerts').split('if($(')[0]+'\nreturn alertText;')();
const settings = Function(code('Approve public inputs').split('if(settings.enabled')[0]+'return settings;')();

test('inactive, credential-free and requires separate public and Slack permission',()=>{
  assert.equal(active,false);
  assert.ok(nodes.every(n=>!n.credentials));
  assert.equal(settings.postToSlack,false);
  assert.equal(settings.enabled,false);
  assert.throws(()=>plan(settings,[],Date.now()));
  assert.equal(load('ledger.csv').trim(),node('Upsert before notifying').parameters.columns.schema.map(r=>r.id).join(','));
});

for(const listing of settings.listings) test(listing.store+' alerts once, only after two comparable declines',()=>{
  const ledger=[];
  const config={...settings,listings:[listing],enabled:true};
  let day=Date.UTC(2026,11,1,12);
  function step(rank,extra={},statusCode=200) {
    const [job]=plan(config,ledger,day);
    const response={statusCode,body:{store:job.store,id:job.appId,country:job.country,observations:[{
      rank,observedDepth:30,source:job.source,locale:'en-US',keyword:job.keyword,basis:'live',dataStatus:'observed',
      checkedAt:new Date(day-1000).toISOString(),...extra
    }]}};
    const row=receive(job,response,day,true);
    const existing=ledger.findIndex(r=>r.rowKey===row.rowKey);
    if(existing>=0)ledger.splice(existing,1);
    ledger.push(row);
    assert.deepEqual(plan(config,ledger,day),[]);
    day+=86400000;
    return row;
  }
  assert.equal(step(2).state,'baseline');
  for(const [extra,status] of [[{source:'Other'}],[{observedDepth:20}],[{locale:'fr-FR'}],[{locale:null}],[{},503],[{dataStatus:'deferred'}],[{country:'JP'}]]) {
    assert.equal(step(4).state,'first drop');
    const skipped=step(6,extra,status);
    assert.equal(skipped.kind,'retry');
    assert.equal(alert(skipped),'');
  }
  assert.equal(step(3).state,'first drop');
  assert.match(alert(step(5)),/#2 → #5 of 30/);
  assert.equal(alert(step(6)),'');
  assert.equal(step(2).state,'recovered');
});
