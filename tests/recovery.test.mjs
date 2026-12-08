import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import vm from 'node:vm';
import * as sync from '../public/state-sync.js';
import {taskFromFields,startTimer,completeTask,normalizeTask} from '../public/task-model.js';

const appSource=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
// Exercise the application's real reload and save callbacks, with browser storage
// and the HTTP boundary replaced. No production records or browser profile used.
const bootstrap=appSource.slice(appSource.indexOf('const syncChannel='),appSource.indexOf('function report('));
const record=()=>taskFromFields({title:'Recovery test',category:'工作',kind:'task'},{id:'t'},'2026-11-21');
const initial=()=>({generation:'g',revision:1,tasks:[record()],reviews:[],categories:['工作'],subtypes:[]});
const storage=()=>{const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key),values};};
function openPage(current,backup,{local=storage(),session=storage()}={}){
  if(backup){local.setItem('old-backup',JSON.stringify(backup));session.setItem('prologue-recovery-key-main','old-backup');}
  const notice={hidden:true,innerHTML:''},error={textContent:''},download={hidden:true};
  const context=vm.createContext({
    ...sync,structuredClone,crypto:{randomUUID},state:structuredClone(current),stateUrl:'/api/state',isDemo:false,
    localStorage:local,sessionStorage:session,BroadcastChannel:undefined,
    $:selector=>({'#sync-notice':notice,'#error':error,'#download-recovery':download})[selector],esc:String,
    window:{addEventListener(){}},document:{addEventListener(){},querySelector:()=>null,visibilityState:'visible'},
    reviewUI:{draft:null},mutating:false,render(){},setInterval(){},validateTimeState(){},
    createStateClient:(state,options)=>sync.createStateClient(state,{...options,fetcher:async(_url,request)=>({ok:true,json:async()=>request?{...JSON.parse(request.body),revision:current.revision+1}:current})}),
  });
  vm.runInContext(bootstrap+'\nglobalThis.page={save:persist,refresh:refreshState};',context);
  return {...context.page,notice,download,local,session};
}

test('reloading after a rejected unchanged save does not report unsaved edits',()=>{
  const state=initial(),backup={base:state,local:structuredClone(state),reason:'本页版本过旧',time:'2026-11-17T08:00:00Z'};
  const page=openPage(state,backup);
  assert.equal(page.notice.hidden,true,'a retained snapshot without edits is not unsaved work');
  assert.equal(page.local.getItem('old-backup'),JSON.stringify(backup),'keep the recovery snapshot');
});

function completedTimer(){
  const base=initial(),start='2026-11-21T01:32:44.973Z';
  base.tasks=[startTimer(record(),new Date(start))];
  const local=structuredClone(base);local.tasks=[completeTask(base.tasks[0],'2026-11-21',new Date('2026-11-21T01:59:24.463Z'))];
  const current={...structuredClone(base),revision:3,tasks:[completeTask(base.tasks[0],'2026-11-21',new Date('2026-11-21T01:59:37.863Z'))]};
  return {base,local,current};
}

test('a later successful completion of the same timer resolves the old warning without losing its export',()=>{
  const {base,local,current}=completedTimer(),backup={base,local};
  let page=openPage(current,backup);
  assert.equal(sync.recoveryStatus(backup,current),'covered');
  assert.equal(page.notice.hidden,true);assert.equal(page.download.hidden,false);
  const original=page.local.getItem('old-backup');
  for(let reload=0;reload<3;reload++)page=openPage(current,null,page);
  assert.equal(page.notice.hidden,true);assert.equal(page.download.hidden,false);
  assert.equal(page.local.values.size,1,'reloads must not copy the backup forever');
  assert.equal(page.local.getItem('old-backup'),original);
});

test('unresolved edits remain visible, survive unrelated saves, and resolve only on a confirmed save',async()=>{
  const base=initial(),local=structuredClone(base);local.tasks[0].title='Recovered title';
  const page=openPage(base,{base,local});
  assert.equal(page.notice.hidden,false);assert.match(page.notice.innerHTML,/此前保存失败/);
  assert.match(page.notice.innerHTML,/保留备份并关闭提醒/);
  assert.doesNotMatch(page.notice.innerHTML,/检测到本标签页之前未保存的修改/);
  await page.save({...base,reviews:[{id:'r',text:'Another edit'}]});
  assert.equal(page.notice.hidden,false,'an unrelated save does not resolve the historical edit');
  await page.save({...local,reviews:[{id:'r',text:'Another edit'}]});
  assert.equal(page.notice.hidden,true);assert.equal(page.download.hidden,false);
});

test('remote refresh resolves changes already saved by another tab while retaining independent server edits',async()=>{
  const base=initial(),current=structuredClone(base),local=structuredClone(base);local.tasks[0].progress=50;
  const page=openPage(current,{base,local});assert.equal(page.notice.hidden,false);
  current.revision=2;current.tasks[0].progress=50;current.tasks[0].title='Independent server edit';
  await page.refresh();assert.equal(page.notice.hidden,true);
});

test('field order, task normalization and revision metadata are not unsaved edits',()=>{
  const base=initial(),local=structuredClone(base);
  local.tasks=local.tasks.map(t=>Object.fromEntries(Object.entries(t).reverse()));
  local.revision=99;
  assert.equal(sync.recoveryStatus({base,local},base),'unchanged');
  const legacy={id:'t',title:'Legacy',kind:'task',category:'工作',date:'2026-11-21',minutes:30};
  base.tasks=[legacy];local.tasks=[normalizeTask(legacy)];
  assert.equal(sync.recoveryStatus({base,local},base),'unchanged');
});

test('manual interval corrections and earlier server stops are not silently treated as saved',()=>{
  const {base,local,current}=completedTimer();
  current.tasks[0]=completeTask(base.tasks[0],'2026-11-21',new Date('2026-11-21T01:59:20.000Z'));
  assert.equal(sync.recoveryStatus({base,local},current),'pending');
  const edited=structuredClone(local);edited.tasks[0].sessions[0].end='2026-11-21T01:59:00.000Z';
  assert.equal(sync.recoveryStatus({base:local,local:edited},current),'pending','do not hide a requested shortening of an existing interval');
  base.tasks[0].activeTimer=null;local.tasks[0].sessions[0].source='manual';current.tasks[0].sessions[0].source='manual';
  assert.equal(sync.recoveryStatus({base,local},current),'pending');
});

test('new tasks, record deletions, review edits and catalog changes are checked independently',()=>{
  for(const change of [
    s=>s.tasks.push({...record(),id:'new'}),s=>s.tasks.pop(),
    s=>s.reviews.push({id:'r',text:'Recovery review',deletedAt:null}),
    s=>s.categories.push('学习'),s=>s.subtypes.push({category:'工作',name:'Project'}),
  ]){
    const base=initial(),local=structuredClone(base);change(local);
    assert.equal(sync.recoveryStatus({base,local},base),'pending');
    const remote=structuredClone(local);remote.revision++;
    assert.equal(sync.recoveryStatus({base,local},remote),'covered');
  }
});

test('unknown backups and a changed database generation remain available for review',()=>{
  const base=initial(),local=structuredClone(base);local.tasks[0].progress=25;
  for(const backup of [{base,local:{...local,generation:'other'}},{base:{...base,tasks:null},local},{unexpected:'old format'}]){
    const page=openPage(base,backup);assert.equal(page.notice.hidden,false);assert.equal(page.download.hidden,false);
  }
  assert.equal(sync.recoveryStatus({base,local},{...local,generation:'new'}),'pending');
});

test('acknowledging a historical reminder keeps the snapshot and export through reloads',()=>{
  const base=initial(),local=structuredClone(base);local.tasks[0].title='Unresolved';
  const saved=storage(),session=storage(),backup={base,local};
  saved.setItem('old-backup:ack','1');
  const page=openPage(base,backup,{local:saved,session});
  assert.equal(page.notice.hidden,true);assert.equal(page.download.hidden,false);
  assert.equal(saved.getItem('old-backup'),JSON.stringify(backup));
  const next=openPage(base,null,page);assert.equal(next.notice.hidden,true);assert.equal(next.download.hidden,false);
});

test('duplicated tabs write separate recovery snapshots and retain their shared historical backup',async()=>{
  const base=initial(),local=structuredClone(base);local.tasks[0].title='Original backup';
  const shared=storage(),backup={base,local},old=JSON.stringify(backup);
  const legacy={...base,revision:undefined};
  const a=openPage(legacy,backup,{local:shared}),b=openPage(legacy,backup,{local:shared});
  await assert.rejects(a.save({...legacy,tasks:[{...record(),title:'Tab A'}]}));
  await assert.rejects(b.save({...legacy,tasks:[{...record(),title:'Tab B'}]}));
  const keyA=a.session.getItem('prologue-recovery-key-main'),keyB=b.session.getItem('prologue-recovery-key-main');
  assert.notEqual(keyA,keyB);assert.equal(shared.getItem('old-backup'),old);
  assert.equal(JSON.parse(shared.getItem(keyA)).local.tasks[0].title,'Tab A');
  assert.equal(JSON.parse(shared.getItem(keyB)).local.tasks[0].title,'Tab B');
  const next=openPage(base,null,a);assert.equal(next.notice.hidden,false);assert.equal(next.download.hidden,false);
});
