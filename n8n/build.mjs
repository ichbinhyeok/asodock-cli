import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {reviewSheet} from '../sheet.mjs';

// Keep a portable workflow that uses built-in nodes and executes offline by default.
export function workflow() {
  const rows=JSON.parse(readFileSync(new URL('../examples/sheet-rows.json',import.meta.url),'utf8'));
  const engine=reviewSheet.toString().replaceAll('\r\n','\n');
  const nodes=[],connections={};
  const add=(name,type,typeVersion,position,parameters,extra={})=>{
    nodes.push({id:'7abc0231-ce11-4d78-8bb4-'+String(nodes.length+1).padStart(12,'0'),
      name,type:'n8n-nodes-base.'+type,typeVersion,position,parameters,...extra});
    return name;
  };
  const code=(name,pos,jsCode)=>add(name,'code',2,pos,{mode:'runOnceForAllItems',jsCode});
  const connect=(from,to,output=0)=>{
    const outputs=(connections[from]??={main:[]}).main;
    (outputs[output]??=[]).push({node:to,type:'main',index:0});
  };
  const trigger=add('Run sample','manualTrigger',1,[0,0],{});
  const demo=code('Offline sample rows',[220,0],'// Synthetic evidence. Replace this node with Get Row(s) from your own sheet.\nreturn '+JSON.stringify(rows,null,2)+'.map(json=>({json}));');
  const fromWorkflow=add('Rows from a parent workflow','executeWorkflowTrigger',1.1,[220,230],{inputSource:'passthrough'});
  const plan=code('Plan public lookup',[490,0],[
    '// Leave this false until you have approved the sheet source and public search fields.',
    'const allowPublic = false;', engine,
    'const rows=$input.all().map(item=>item.json);',
    'const {request}=reviewSheet(rows,allowPublic);',
    'return [{json:{rows,request,allowPublic}}];'
  ].join('\n'));
  const gate=add('One approved request','if',2.2,[720,0],{conditions:{
    options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},
    conditions:[{id:'028cd9fb-f1d0-47ef-a0e7-c16d680d1d21',leftValue:'={{ Boolean($json.request) }}',rightValue:'',
      operator:{type:'boolean',operation:'true',singleValue:true}}],
    combinator:'and'},options:{}});
  const post=add('Read public ranks','httpRequest',4.2,[970,-115],{
    method:'POST',url:'https://asodock.com/api/v1/public/ranks',sendBody:true,specifyBody:'json',
    jsonBody:'={{ $json.request }}',options:{timeout:30000,redirect:{redirect:{followRedirects:false}},
      response:{response:{fullResponse:true,neverError:true,responseFormat:'json'}}}
  },{onError:'continueRegularOutput',retryOnFail:false});
  const review=code('Reviewed rows',[1200,20],[engine,
    "const {rows,request,allowPublic}=$('Plan public lookup').first().json;",
    'const http=request ? $input.first().json : null;',
    'return reviewSheet(rows,allowPublic,http).reviewed.map(json=>({json}));'
  ].join('\n'));
  const changes=code('Changes only',[1450,20],[
    '// Deliberately omit notes, group names and other original columns.',
    'return $input.all().flatMap(({json:{asodock:a}},index)=>a.status==="changed"',
    '  ? [{json:{...a.current,...a.change},pairedItem:{item:index}}] : []);'
  ].join('\n'));
  connect(trigger,demo);connect(demo,plan);connect(fromWorkflow,plan);connect(plan,gate);
  connect(gate,post);connect(gate,review,1);connect(post,review);connect(review,changes);
  add('Instructions','stickyNote',1,[0,-395],{
    width:800,height:300,color:5,
    content:'# Compare approved public ranks with your existing sheet\nManual run uses eight synthetic rows and makes **zero searches**. Expect a single 17 → 23 change.\n\nReplace Offline sample rows with Google Sheets Get Row(s), or call the sub-workflow with one item per row. Preserve columns. Provide appUrl, country, keyword, rank, source, checkedAt (UTC), observedDepth and language when known.\n\nLive reads require both allowPublic = true in Plan public lookup and an approved boolean allowPublic per row, plus request = missing or recheck. Never trust flags from an unreviewed sheet. One app, one country and up to five phrases per run.'
  });
  add('Reading the result','stickyNote',1,[900,-450],{
    width:750,height:255,color:3,
    content:'# Keep the audit and changes separate\nReviewed rows includes all original columns and asodock status. Retain that state privately for your next run. Changes only emits one row per confirmed movement and can be empty. As a sub-workflow the parent receives this last output.\n\nNo sheet writes or notifications. The host can retain execution details. Check privacy and permissions before connecting a real sheet.\n\n[Fields and CLI replay](https://github.com/ichbinhyeok/asodock-cli/tree/v1.1.0/n8n)'
  });
  return {name:'ASODock • Review ASO sheet rows and show confirmed changes',active:false,nodes,connections,
    settings:{executionOrder:'v1',saveDataSuccessExecution:'none',saveDataErrorExecution:'none',saveManualExecutions:false}};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  writeFileSync(new URL('./asodock-sheet-review.json',import.meta.url),JSON.stringify(workflow(),null,2)+'\n');
