import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {growthSchedule,addGrowthTasks,saveGrowthWeek,saveGrowthSettings,growthSummary,growthReviewText,defaultGrowthSettings,validateGrowthState,addDays,growthWeek,growthSettings,ENGLISH_STAGES,TRADING_STAGES} from '../public/growth-model.js';
import {growthPage} from '../public/growth-view.js';
import {todayTasks,completeTask,startTimer,stopTimer,taskFromFields,periodStats,countsForCompletion} from '../public/task-model.js';
import {dailyStats,reviewMarkdown} from '../public/time-analytics.js';
import {createStateClient,mergeState,recoveryStatus} from '../public/state-sync.js';
const monday='2026-11-30',tuesday='2026-12-01';
const blank=()=>({generation:'g',revision:0,categories:['工作','学习','生活'],subtypes:[],tasks:[],reviews:[],growthSettings:[defaultGrowthSettings(monday)],growthWeeks:[]});
const legacyTask=()=>({...taskFromFields({title:'Legacy English',category:'学习',kind:'task'},{id:'growth:'+monday+':listen-read'},monday),rollover:false,growthModule:'english',growth:{date:monday,slotId:'listen-read',week:1,plannedMinutes:75,optional:true}});

test('dual-track week allocates 8h English, 8h trading and 3h reading, with optional leisure outside 19h',()=>{
  const state=blank(),slots=growthSchedule(state,monday),core=slots.filter(s=>!s.optional);
  assert.equal(slots.length,13);assert.equal(core.length,11);
  assert.equal(core.reduce((n,s)=>n+s.reserved,0),1140);assert.equal(core.reduce((n,s)=>n+s.minutes,0),1065);
  assert.deepEqual(['english','trading','reading'].map(m=>core.filter(s=>s.module===m).reduce((n,s)=>n+s.reserved,0)),[480,480,180]);
  assert.equal(new Set(core.filter(s=>s.module==='english').map(s=>s.date)).size,7);
  assert.equal(slots.filter(s=>s.start==='21:30').length,2);assert.ok(slots.filter(s=>s.start==='21:30').every(s=>s.end==='22:30'&&s.optional));
  for(const d of [0,2,4])assert.ok(slots.filter(s=>s.date===addDays(monday,d)).every(s=>s.start==='05:30'&&s.module==='english'));
});
test('deep blocks retain the documented steps and correct break-adjusted focus',()=>{
  const slots=growthSchedule(blank(),monday),english=slots.find(s=>s.id==='v2-english-deep'),sat=slots.find(s=>s.id==='v2-reading-close'),sun=slots.find(s=>s.id==='v2-trading-close');
  assert.deepEqual([english.minutes,english.reserved,english.end],[110,120,'07:30']);assert.match(english.steps.join(' '),/边听边看 2 遍/);
  assert.deepEqual([sat.minutes,sat.reserved,sat.end],[165,180,'08:30']);assert.deepEqual([sun.minutes,sun.reserved,sun.end],[210,240,'09:30']);
});
test('English has 8 weeks and trading continues through week 12 with no premature six-week cutoff',()=>{
  const state=blank();assert.equal(ENGLISH_STAGES.at(-1).to,8);assert.equal(TRADING_STAGES.at(-1).to,12);
  for(const week of [7,8,9,12])assert.ok(growthSchedule(state,addDays(monday,(week-1)*7)).every(s=>s.week===week));
  assert.equal(growthSchedule(state,addDays(monday,84)).length,0);assert.equal(growthSchedule(state,addDays(monday,-7)).length,0);
  const html=growthPage(state,{week:addDays(monday,77)},addDays(monday,77));assert.match(html,/第 12 \/ 12 周/);assert.match(html,/英语 8 周/);assert.match(html,/交易 12 周/);
});
test('today creation is idempotent, skips optional leisure by default and does not roll over',()=>{
  const state=blank(),once=addGrowthTasks(state,tuesday,null,tuesday),twice=addGrowthTasks(once,tuesday,null,tuesday);
  assert.equal(state.tasks.length,0);assert.equal(once.tasks.length,2);assert.deepEqual(twice,once);
  assert.ok(once.tasks.every(t=>!t.growth.optional&&t.growth.planVersion===2&&t.minutes===0));
  assert.equal(todayTasks(once.tasks,addDays(tuesday,1)).length,0);
  const leisure=addGrowthTasks(once,tuesday,'v2-leisure',tuesday);assert.equal(leisure.tasks.length,3);assert.equal(countsForCompletion(leisure.tasks[2]),false);
  assert.throws(()=>addGrowthTasks(state,tuesday,null,monday),/只能把今天/);
});
test('degradation preserves English daily warmth or allows rest without deleting existing execution',()=>{
  let state=addGrowthTasks(blank(),tuesday,null,tuesday);state.tasks[0]=startTimer(state.tasks[0],new Date(tuesday+'T05:30:00'));
  const before=structuredClone(state.tasks);
  state=saveGrowthWeek(state,monday,{mode:'keepWarm',notes:'Need sleep'});
  const reduced=growthSchedule(state,monday);assert.equal(reduced.length,7);assert.ok(reduced.every(s=>s.module==='english'&&s.minutes===20));assert.deepEqual(state.tasks,before);
  state=saveGrowthWeek(state,monday,{mode:'rest'});assert.equal(growthSchedule(state,monday).length,0);assert.deepEqual(state.tasks,before);
});
test('week 8 assessment is explicit; maintenance only reassigns mornings from week 9 onward',()=>{
  const state=blank(),next=saveGrowthSettings(state,{startDate:monday,englishAfter8:'maintenance'});
  assert.ok(growthSchedule(state,addDays(monday,56)).some(s=>s.id==='v2-english-deep'));
  assert.ok(growthSchedule(next,addDays(monday,49)).some(s=>s.id==='v2-english-deep'));
  const week9=growthSchedule(next,addDays(monday,56));assert.equal(week9.filter(s=>s.id==='v2-replay').length,3);
  assert.equal(week9.filter(s=>s.module==='english').reduce((n,s)=>n+s.minutes,0),140);
  assert.equal(growthPage(next,{week:addDays(monday,56)},monday).includes('第 8 周动态评估'),true);
});
test('new English enters completion and actual-time reports; legacy interest and leisure keep their original treatment',()=>{
  let state=addGrowthTasks(blank(),monday,null,monday),task=state.tasks[0];
  task=completeTask(stopTimer(startTimer(task,new Date(monday+'T05:30:00')),new Date(monday+'T06:00:00')),monday,new Date(monday+'T06:00:00'));
  const leisure={...taskFromFields({title:'Relax',category:'学习',kind:'task'},{id:'relax'},monday),growthModule:'reading',growth:{optional:true}};
  state.tasks=[task,legacyTask(),leisure];const now=new Date(monday+'T23:00:00');
  assert.deepEqual([dailyStats(state.tasks,monday,now).done,dailyStats(state.tasks,monday,now).tasks],[1,1]);
  assert.equal(periodStats(state.tasks,'week',monday,now).tasks,1);
  assert.equal(growthSummary(state,monday,'week',now).modules.find(m=>m.id==='english').seconds,1800);
  assert.equal(countsForCompletion({...task,growth:undefined,growthPlanVersion:2}),true);
});
test('old settings, week outcomes and task IDs remain intact and accessible when adding new-plan records',()=>{
  const state=blank();state.growthSettings=[{id:'main',startDate:monday,englishMinutes:75,weekdayStart:'05:30',weekendStart:'05:30'}];
  const oldWeek={id:monday,mode:'noEnglish',checks:{concept:true},notes:'Keep old notes',sleep:'7h',energy:'Fine'};
  state.growthWeeks=[oldWeek];state.tasks=[legacyTask()];validateGrowthState(state);
  assert.equal(growthSettings(state).englishMinutes,120);assert.equal(growthWeek(state,monday).mode,'normal');
  const next=addGrowthTasks(state,monday,null,monday);assert.equal(next.tasks.length,2);assert.deepEqual(next.tasks[0],state.tasks[0]);
  assert.match(growthPage(next,{week:monday},monday),/Legacy English/);
  const saved=saveGrowthWeek(next,monday,{mode:'normal',notes:'New notes',englishRoutine:'on'});
  assert.deepEqual(saved.growthWeeks[0].previousPlan,oldWeek);assert.deepEqual(state.growthWeeks[0],oldWeek);
  assert.match(growthReviewText(saved,'week',monday),/Keep old notes/);
});
test('milestone acceptance, vocabulary and scores persist into review exports without auto-completing goals',()=>{
  const endWeek=addDays(monday,7),state=saveGrowthWeek(blank(),endWeek,{mode:'normal',englishStage:'on',tradingStage:'on',vocabulary:'650',newWords:'65',listeningScore:'82',readingScore:'70',notes:'Evidence notes'});
  const record=state.growthWeeks[0];assert.equal(record.vocabulary,650);assert.equal(record.checks.englishStage,true);
  const text=growthReviewText(state,'week',endWeek);assert.match(text,/累计识别词汇：650/);assert.match(text,/听力样题正确率（%）：82/);assert.match(text,/\[x\] 阶段验收/);
  const md=reviewMarkdown({kind:'week',date:endWeek,text:'My review'},state.tasks,new Date(endWeek+'T23:00:00'),state);assert.match(md,/Evidence notes/);assert.match(md,/My review/);
  const onlyScore=saveGrowthWeek(blank(),endWeek,{mode:'normal',vocabulary:'1500',listeningScore:'100'});assert.equal(onlyScore.growthWeeks[0].checks.englishStage,false);
});
test('configuration, metrics and stored content are validated and escaped',()=>{
  const state=saveGrowthSettings(blank(),{startDate:tuesday,weekdayStart:'06:00',weekendStart:'08:00'});
  assert.equal(state.growthSettings[0].startDate,monday);assert.equal(growthSchedule(state,monday)[0].end,'08:00');
  assert.throws(()=>saveGrowthSettings(state,{startDate:'bad'}),/日期/);
  assert.throws(()=>saveGrowthSettings(state,{startDate:monday,englishAfter8:'automatic'}),/无效/);
  assert.throws(()=>saveGrowthWeek(state,monday,{mode:'normal',listeningScore:'101'}),/数值无效/);
  assert.throws(()=>saveGrowthWeek(state,monday,{mode:'normal',vocabulary:'-1'}),/数值无效/);
  const saved=saveGrowthWeek(state,monday,{mode:'normal',notes:'<script>alert(1)</script>'});assert.match(growthPage(saved,{week:monday},tuesday),/&lt;script&gt;/);
});
test('different weeks merge independently and competing edits retain recovery data',()=>{
  const base=blank(),a=saveGrowthWeek(base,monday,{mode:'normal',notes:'Week 1'}),b=saveGrowthWeek(base,addDays(monday,7),{mode:'keepWarm',vocabulary:'650'});
  const merged=mergeState(base,a,b);assert.equal(merged.growthWeeks.length,2);
  assert.throws(()=>mergeState(base,a,saveGrowthWeek(base,monday,{mode:'rest'})),/计划周记录/);
  assert.equal(recoveryStatus({base,local:a},base),'pending');assert.equal(recoveryStatus({base,local:a},merged),'covered');
});
test('HTTP persists the new schedule, week metrics and old-client submissions without dropping planning data',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'prologue-growth-')),child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'3058',DATA_DIR:dir}});
  try{
    await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',code=>reject(Error('Server exited '+code)))});
    const url='http://127.0.0.1:3058/api/state';for(const file of ['growth-model.js','growth-view.js'])assert.equal((await fetch('http://127.0.0.1:3058/'+file)).status,200);
    let state=await fetch(url).then(r=>r.json());state=await createStateClient(state,{url}).save({...state,growthSettings:blank().growthSettings});
    const a=createStateClient(state,{url}),b=createStateClient(state,{url});
    await Promise.all([a.save(addGrowthTasks(state,tuesday,'v2-warm',tuesday)),b.save(addGrowthTasks(state,tuesday,'v2-draft',tuesday))]);
    state=await fetch(url).then(r=>r.json());assert.equal(state.tasks.length,2);
    state=await createStateClient(state,{url}).save(saveGrowthWeek(state,monday,{mode:'keepWarm',vocabulary:'700',notes:'Saved outcome'}));
    const legacy=structuredClone(state);delete legacy.growthSettings;delete legacy.growthWeeks;
    const response=await fetch(url,{method:'PUT',body:JSON.stringify(legacy)});assert.equal(response.status,200);state=await response.json();
    assert.equal(state.growthWeeks[0].vocabulary,700);assert.equal(state.growthSettings[0].planVersion,2);
    const downgraded=structuredClone(state);delete downgraded.growthWeeks[0].planVersion;delete downgraded.growthWeeks[0].checks;downgraded.growthWeeks[0].checks={rules:true};downgraded.growthWeeks[0].mode='normal';
    const rejected=await fetch(url,{method:'PUT',body:JSON.stringify(downgraded)});assert.equal(rejected.status,409);assert.equal((await rejected.json()).code,'CLIENT_UPGRADE_REQUIRED');
    assert.equal((await fetch(url).then(r=>r.json())).growthWeeks[0].vocabulary,700);
    const invalid=structuredClone(state);invalid.growthWeeks[0].readingScore=101;assert.equal((await fetch(url,{method:'PUT',body:JSON.stringify(invalid)})).status,400);
    assert.deepEqual(JSON.parse(await readFile(join(dir,'store.json'),'utf8')),state);
    const week12=addDays(monday,77);state=await createStateClient(state,{url}).save(addGrowthTasks(state,week12,null,week12));
    assert.ok(state.tasks.some(t=>t.growth.week===12));
  }finally{const exit=new Promise(resolve=>child.once('exit',resolve));child.kill();await exit;await rm(dir,{recursive:true,force:true});}
});
