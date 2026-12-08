import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {growthSchedule,addGrowthTasks,saveGrowthWeek,saveGrowthSettings,growthSummary,growthReviewText,defaultGrowthSettings,validateGrowthState,addDays} from '../public/growth-model.js';
import {growthPage} from '../public/growth-view.js';
import {todayTasks,completeTask,startTimer,stopTimer,updateTotal} from '../public/task-model.js';
import {dailyStats,reviewMarkdown} from '../public/time-analytics.js';
import {editSession} from '../public/time-model.js';
import {createStateClient,mergeState,recoveryStatus} from '../public/state-sync.js';
const monday='2026-11-30',tuesday='2026-12-01';
const blank=()=>({generation:'g',revision:0,categories:['工作','学习','生活'],subtypes:[],tasks:[],reviews:[],growthSettings:[defaultGrowthSettings(monday)],growthWeeks:[]});

test('the full weekly plan preserves rest, counts weekend breaks separately, and has 6 bounded curriculum weeks',()=>{
  const state=blank(),slots=growthSchedule(state,monday);
  assert.equal(slots.length,11);
  assert.equal(slots.reduce((n,s)=>n+s.reserved,0),19*60);
  assert.equal(slots.reduce((n,s)=>n+s.minutes,0),18*60);
  assert.equal(slots.filter(s=>s.module!=='english').length,7);
  assert.equal(slots.filter(s=>s.start==='21:30').length,2);
  assert.ok(slots.filter(s=>s.start==='21:30').every(s=>s.end==='22:30'));
  for(const day of [0,2,4])assert.ok(slots.filter(s=>s.date===addDays(monday,day)).every(s=>s.start<'20:00'));
  assert.equal(growthSchedule(state,addDays(monday,35))[0].week,6);
  assert.equal(growthSchedule(state,addDays(monday,42)).length,0);
  assert.equal(growthSchedule(state,addDays(monday,-7)).length,0);
});
test('today creation is explicit and idempotent; unfinished growth tasks do not roll over',()=>{
  const state=blank(),once=addGrowthTasks(state,tuesday,null,tuesday),twice=addGrowthTasks(once,tuesday,null,tuesday);
  assert.equal(state.tasks.length,0);assert.equal(once.tasks.length,2);assert.deepEqual(twice,once);
  assert.ok(once.tasks.every(t=>t.started===tuesday&&t.rollover===false&&t.minutes===0));
  assert.equal(todayTasks(once.tasks,addDays(tuesday,1)).length,0);
  assert.equal(once.subtypes.length,2);
  assert.throws(()=>addGrowthTasks(state,tuesday,null,monday),/只能把今天/);
  assert.throws(()=>addGrowthTasks(state,addDays(monday,42),null,addDays(monday,42)),/没有/);
});
test('degradation removes only future arrangements, preserving actual tasks, timers and outcomes',()=>{
  let state=addGrowthTasks(blank(),tuesday,null,tuesday);
  state.tasks[0]=startTimer(state.tasks[0],new Date(tuesday+'T05:30:00'));
  const before=structuredClone(state.tasks);
  state=saveGrowthWeek(state,monday,{mode:'noEnglish',rules:'on',notes:'Keep rest'});
  assert.deepEqual(state.tasks,before);assert.equal(growthSchedule(state,monday).filter(s=>s.module==='english').length,0);
  state=saveGrowthWeek(state,monday,{mode:'mainOnly'});
  assert.ok(growthSchedule(state,monday).every(s=>s.module==='trading'));assert.deepEqual(state.tasks,before);
});
test('timer and manual time enter weekly/monthly growth statistics, while English does not lower daily completion',()=>{
  let state=addGrowthTasks(blank(),tuesday,null,tuesday);
  state.tasks=state.tasks.map(t=>t.growthModule==='reading'?completeTask(stopTimer(startTimer(t,new Date(tuesday+'T21:30:00')),new Date(tuesday+'T22:00:00')),tuesday,new Date(tuesday+'T22:00:00'))
    :updateTotal(editSession(t,{start:tuesday+'T05:30:00',end:tuesday+'T05:45:00'},'manual',new Date(tuesday+'T23:00:00'))));
  const now=new Date(tuesday+'T23:00:00'),weekly=growthSummary(state,tuesday,'week',now),monthly=growthSummary(state,tuesday,'month',now);
  assert.equal(weekly.modules.find(m=>m.id==='reading').seconds,1800);
  assert.equal(weekly.modules.find(m=>m.id==='english').seconds,900);
  assert.equal(monthly.modules.find(m=>m.id==='reading').seconds,1800);
  assert.deepEqual([dailyStats(state.tasks,tuesday,now).done,dailyStats(state.tasks,tuesday,now).tasks],[1,1]);
  state=saveGrowthWeek(state,monday,{mode:'normal',concept:'on',sleep:'7h',energy:'Rested',notes:'Chapter notes'});
  const text=growthReviewText(state,'week',tuesday,now);
  assert.match(text,/实际 30 分钟/);assert.match(text,/\[x\] 吃透一个叙事维度/);assert.match(text,/Chapter notes/);
  const md=reviewMarkdown({kind:'week',date:monday,text:'My review'},state.tasks,now,state);
  assert.match(md,/## 成长计划/);assert.match(md,/Rested/);assert.match(md,/My review/);
});
test('settings validation and HTML escaping protect stored content without losing prior records',()=>{
  let state=saveGrowthSettings(blank(),{startDate:tuesday,englishMinutes:'60',weekendStart:'08:00'});
  assert.equal(state.growthSettings[0].startDate,monday);
  assert.equal(growthSchedule(state,monday).find(s=>s.id==='validate').end,'12:00');
  const shifted=saveGrowthSettings(state,{startDate:monday,englishMinutes:75,weekdayStart:'06:00',weekendStart:'08:00'});
  assert.equal(growthSchedule(shifted,monday)[0].end,'08:00');
  assert.throws(()=>saveGrowthSettings(state,{startDate:'bad',englishMinutes:75,weekendStart:'05:30'}),/日期/);
  assert.throws(()=>saveGrowthSettings(state,{startDate:monday,englishMinutes:120,weekendStart:'05:30'}),/无效/);
  state=saveGrowthWeek(state,monday,{mode:'normal',notes:'<script>alert(1)</script>'});
  assert.match(growthPage(state,{week:monday},tuesday),/&lt;script&gt;/);
  const invalid=structuredClone(state);invalid.growthWeeks[0].mode='unknown';assert.throws(()=>validateGrowthState(invalid),/无效/);
});
test('plan state merges different weeks without losing other tab task edits; same week conflict retains recovery',()=>{
  const base=blank(),a=saveGrowthWeek(base,monday,{mode:'normal',notes:'Week 1'}),b=saveGrowthWeek(base,addDays(monday,7),{mode:'mainOnly',notes:'Week 2'});
  const merged=mergeState(base,a,b);assert.equal(merged.growthWeeks.length,2);
  const competing=saveGrowthWeek(base,monday,{mode:'noEnglish',notes:'Other edit'});
  assert.throws(()=>mergeState(base,a,competing),/计划周记录/);
  assert.equal(recoveryStatus({base,local:a},base),'pending');assert.equal(recoveryStatus({base,local:a},merged),'covered');
});
test('HTTP round trip serves all planning modules, retains plan state for legacy clients and rejects invalid records',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'prologue-growth-'));
  const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'3058',DATA_DIR:dir}});
  try{
    await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',code=>reject(Error('Server exited '+code)))});
    const url='http://127.0.0.1:3058/api/state';
    for(const file of ['growth-model.js','growth-view.js'])assert.equal((await fetch('http://127.0.0.1:3058/'+file)).status,200);
    let state=await fetch(url).then(r=>r.json());assert.equal(state.tasks.length,0);assert.equal(state.reviews.length,0);assert.equal(state.growthSettings.length,1);
    const client=createStateClient(state,{url});state=await client.save({...state,growthSettings:blank().growthSettings});
    const a=createStateClient(state,{url}),b=createStateClient(state,{url});
    await Promise.all([a.save(addGrowthTasks(state,tuesday,'listen-read',tuesday)),b.save(addGrowthTasks(state,tuesday,'verify',tuesday))]);
    state=await fetch(url).then(r=>r.json());assert.equal(state.tasks.length,2);
    state=await createStateClient(state,{url}).save(saveGrowthWeek(state,monday,{mode:'normal',rules:'on',notes:'Saved outcome'}));
    const legacy=structuredClone(state);delete legacy.growthSettings;delete legacy.growthWeeks;
    const response=await fetch(url,{method:'PUT',body:JSON.stringify(legacy)});assert.equal(response.status,200);state=await response.json();
    assert.equal(state.growthWeeks[0].notes,'Saved outcome');assert.equal(state.growthSettings[0].startDate,monday);
    const invalid=structuredClone(state);invalid.growthSettings[0].weekendStart='23:00';
    assert.equal((await fetch(url,{method:'PUT',body:JSON.stringify(invalid)})).status,400);
    assert.deepEqual(JSON.parse(await readFile(join(dir,'store.json'),'utf8')),state);
  }finally{const exit=new Promise(resolve=>child.once('exit',resolve));child.kill();await exit;await rm(dir,{recursive:true,force:true});}
});
