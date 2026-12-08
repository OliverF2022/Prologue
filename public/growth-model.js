import {isDate,localDay,periodBounds,taskFromFields,rememberSubtype,stopTimer} from './task-model.js';

export const GROWTH_MODULES=[
  {id:'trading',name:'交易学习',role:'主线',subtype:'交易研究',color:'#657d58'},
  {id:'reading',name:'小说阅读',role:'副线',subtype:'小说阅读',color:'#ae8257'},
  {id:'english',name:'英语听读',role:'兴趣 · 可选',subtype:'英语听读',color:'#7193ac'},
];
export const GROWTH_MODES={normal:'正常节奏',noEnglish:'暂缓英语',mainOnly:'只保主线'};
export const ROADMAP=[
  ['市场结构与趋势定义','故事：时间顺序与悬念','选定一套 A1 材料，跑通听读'],
  ['核心信号与入场条件','人物（上）：扁平人物','保持短时听读与旧音频泛听'],
  ['止损逻辑与认错条件','人物（下）：圆形人物','脱离文本复听第一周音频'],
  ['仓位管理与风险约束','情节：因果、伏笔与转折','扩大 A1 泛读，只查关键生词'],
  ['止盈与出场机制','视角与叙述者','尝试听稍长的对话或故事'],
  ['整合一页纸《交易系统 v1.0》','图式与节奏：总整合','回听前几周材料，感受理解进步'],
];
export const GROWTH_CHECKS=[
  {id:'rules',module:'trading',label:'吃透一个核心模块，完成书面规则定稿'},
  {id:'cases',module:'trading',label:'新增 20–30 张有标注的历史图案例'},
  {id:'firewall',module:'trading',label:'新规则经过验证、写入清单，下周才用于实盘'},
  {id:'concept',module:'reading',label:'吃透一个叙事维度，产出一页概念卡片'},
  {id:'details',module:'reading',label:'在小说中找到 3–5 处具体写作细节'},
  {id:'stories',module:'english',label:'听懂、读懂 1–2 个有趣的小故事或音频（可选）'},
  {id:'listening',module:'english',label:'周末两次各 15 分钟旧音频泛听（可选）'},
];
export const weekStart=date=>periodBounds('week',date)[0];
export function addDays(date,days){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+days);return localDay(d);}
const daysBetween=(a,b)=>(Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000;
export function defaultGrowthSettings(today=localDay()){return {id:'main',startDate:weekStart(today),englishMinutes:75,weekdayStart:'05:30',weekendStart:'05:30'};}
export function growthSettings(state,today=localDay()){return {...defaultGrowthSettings(today),...state.growthSettings?.[0]};}
export function growthWeek(state,date){return state.growthWeeks?.find(w=>w.id===weekStart(date))||{id:weekStart(date),mode:'normal',checks:{},notes:'',energy:'',sleep:''};}
export function growthWeekNumber(settings,date){return Math.floor(daysBetween(weekStart(date),settings.startDate)/7)+1;}
const clockMinutes=text=>Number(text.slice(0,2))*60+Number(text.slice(3));
export const clockAt=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');

export function growthSchedule(state,date,today=localDay()){
  const settings=growthSettings(state,today),monday=weekStart(date),week=growthWeekNumber(settings,monday),mode=growthWeek(state,monday).mode;
  if(week<1||week>6)return [];
  const result=[],topic=ROADMAP[week-1];
  function slot(day,id,module,start,minutes,reserved,title,steps){
    if((module==='english'&&mode!=='normal')||(module==='reading'&&mode==='mainOnly'))return;
    result.push({id,date:addDays(monday,day),module,week,optional:module==='english',start,
      end:start?clockAt(clockMinutes(start)+reserved):null,minutes,reserved,title,steps});
  }
  slot(0,'concept','trading',settings.weekdayStart,120,120,'系统概念精读 + 知识卡片',['精读核心模块：'+topic[0],'用自己的话整理概念卡片']);
  slot(1,'listen-read','english',settings.weekdayStart,settings.englishMinutes,settings.englishMinutes,'A1 分级听读',['轻扫生词 → 听读 → 盲听','余下晨间时间用于睡眠、锻炼或缓冲']);
  slot(1,'verify','reading','21:30',60,60,'带问题读文本 + 批注',['带着本周 2–3 个观察问题阅读','抓细节，写一句批注；22:30 合书']);
  slot(2,'screen','trading',settings.weekdayStart,120,120,'概念深化 + 历史图初筛',['回忆概念并深化细节','初筛 10–15 张历史走势图']);
  slot(3,'listen-read','english',settings.weekdayStart,settings.englishMinutes,settings.englishMinutes,'A1 分级听读',['保持材料容易理解，不考核背词、口语或写作','主题：'+topic[2]]);
  slot(3,'verify','reading','21:30',60,60,'对照读 + 抓细节',['带问题对照阅读','22:30 合书，避免延长到休息夜']);
  slot(4,'draft','trading',settings.weekdayStart,120,120,'案例整理 + 规则草稿',['梳理正反案例','将观察起草成 1–2 条书面规则']);
  slot(5,'validate','trading',settings.weekendStart,210,240,'历史图验证 + 规则定稿 + 实盘核对',['90 分钟：验证 20–30 张历史图','休息 15 分钟','90 分钟：规则定稿，写清做与不做','休息 15 分钟','30 分钟：只核对是否遵守已定规则']);
  slot(5,'relisten','english',null,15,15,'旧音频泛听',['洗漱、散步或通勤时听旧音频','不查词，无压力，可跳过']);
  slot(6,'lens','reading',settings.weekendStart,210,240,'上周收尾 + 理论精读 + 提炼问题',['30 分钟：归档上周文本批注','休息 15 分钟','90 分钟：精读《小说面面观》：'+topic[1],'休息 15 分钟','90 分钟：提出 2–3 个问题，用短篇或切片拆解']);
  slot(6,'relisten','english',null,15,15,'旧音频泛听',['回听本周旧材料，保持听觉熟悉度','不考核，精力不足可跳过']);
  return result;
}
export const growthTaskId=slot=>'growth:'+slot.date+':'+slot.id;
export function addGrowthTasks(state,date,slotId=null,today=localDay()){
  if(date!==today)throw Error('只能把今天的安排加入今日事项，不预建未来任务或补建历史任务');
  const slots=growthSchedule(state,date,today).filter(s=>s.date===date&&(!slotId||s.id===slotId));
  if(!slots.length)throw Error('该日没有可加入的计划安排，请检查起始周和执行档位');
  const next=structuredClone(state);
  if(!next.categories.includes('学习'))next.categories.push('学习');
  for(const slot of slots){
    const id=growthTaskId(slot),module=GROWTH_MODULES.find(m=>m.id===slot.module);
    if(next.tasks.some(t=>t.id===id))continue;
    const task=taskFromFields({title:module.name+' · '+slot.title,category:'学习',subtype:module.subtype,kind:'task'},{id},today);
    next.tasks.push({...task,rollover:false,growthModule:slot.module,growth:{date:slot.date,slotId:slot.id,week:slot.week,plannedMinutes:slot.minutes,optional:slot.optional}});
    rememberSubtype(next,'学习',module.subtype);
  }
  return next;
}
export function saveGrowthSettings(state,fields,today=localDay()){
  if(!isDate(fields.startDate))throw Error('请选择有效起始日期');
  const next=structuredClone(state);
  next.growthSettings=[{id:'main',startDate:weekStart(fields.startDate),englishMinutes:Number(fields.englishMinutes),weekdayStart:fields.weekdayStart||growthSettings(state,today).weekdayStart,weekendStart:fields.weekendStart}];
  const oldStart=growthSettings(state,today).startDate,newStart=next.growthSettings[0].startDate;
  if(next.tasks.some(t=>t.growth)&&oldStart!==newStart&&(today<addDays(oldStart,42)||newStart<addDays(oldStart,42)))throw Error('已有计划事项，本轮六周结束后才可开始新一轮；现有记录不会清除');
  validateGrowthState(next);return next;
}
export function saveGrowthWeek(state,date,fields){
  const next=structuredClone(state),id=weekStart(date),checks={};
  for(const c of GROWTH_CHECKS)checks[c.id]=Boolean(fields[c.id]);
  const record={id,mode:fields.mode,checks,notes:fields.notes||'',energy:fields.energy||'',sleep:fields.sleep||''};
  next.growthWeeks=(next.growthWeeks||[]).filter(w=>w.id!==id);next.growthWeeks.push(record);
  validateGrowthState(next);return next;
}
export function validateGrowthState(state){
  if(state.growthSettings!==undefined){
    if(!Array.isArray(state.growthSettings)||state.growthSettings.length>1)throw Error('成长计划配置无效');
    for(const s of state.growthSettings){
      if(s.id!=='main'||!isDate(s.startDate)||s.startDate!==weekStart(s.startDate)||![60,75,90].includes(s.englishMinutes)
        ||typeof s.weekendStart!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.weekendStart)||clockMinutes(s.weekendStart)>1110
        ||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.weekdayStart??'05:30')||clockMinutes(s.weekdayStart??'05:30')>1170)throw Error('成长计划日期或时间无效；周末四小时须在 22:30 前结束');
    }
  }
  if(state.growthWeeks!==undefined){
    if(!Array.isArray(state.growthWeeks)||new Set(state.growthWeeks.map(w=>w.id)).size!==state.growthWeeks.length)throw Error('成长计划周记录无效');
    for(const w of state.growthWeeks){
      if(!isDate(w.id)||weekStart(w.id)!==w.id||!Object.hasOwn(GROWTH_MODES,w.mode)||!w.checks||typeof w.checks!=='object'||Array.isArray(w.checks)
        ||Object.entries(w.checks).some(([k,v])=>!GROWTH_CHECKS.some(c=>c.id===k)||typeof v!=='boolean')
        ||typeof w.notes!=='string'||w.notes.length>5000||typeof w.energy!=='string'||w.energy.length>1000
        ||typeof w.sleep!=='string'||w.sleep.length>1000)throw Error('成长计划周记录字段无效');
    }
  }
  for(const t of state.tasks||[]){
    if(t.growthModule&&!GROWTH_MODULES.some(m=>m.id===t.growthModule))throw Error('无效成长方向');
    if(t.growth){
      if(!isDate(t.growth.date)||typeof t.growth.slotId!=='string'||!t.growth.slotId||!GROWTH_MODULES.some(m=>m.id===t.growthModule)
        ||t.id!==growthTaskId({date:t.growth.date,id:t.growth.slotId})||!Number.isInteger(t.growth.week)||t.growth.week<1||t.growth.week>6
        ||!Number.isInteger(t.growth.plannedMinutes)||t.growth.plannedMinutes<=0||typeof t.growth.optional!=='boolean')throw Error('计划事项关联无效');
    }
  }
}
export function growthSummary(state,date,kind='week',now=new Date()){
  const [start,end]=periodBounds(kind,date),slots=kind==='week'?growthSchedule(state,date,localDay(now)):[];
  const modules=GROWTH_MODULES.map(module=>{
    const planned=slots.filter(s=>s.module===module.id),tasks=state.tasks.filter(t=>t.growthModule===module.id);
    const seconds=tasks.reduce((sum,t)=>sum+stopTimer(t,now).timeEntries.filter(e=>e.date>=start&&e.date<end).reduce((n,e)=>n+e.seconds,0),0);
    return {...module,seconds,reserved:planned.reduce((n,s)=>n+s.reserved,0),planned:planned.reduce((n,s)=>n+s.minutes,0),done:planned.filter(s=>tasks.some(t=>t.id===growthTaskId(s)&&t.done)).length,count:planned.length};
  });
  return {start,end,modules,required:modules.filter(m=>m.id!=='english').reduce((n,m)=>n+m.count,0),done:modules.filter(m=>m.id!=='english').reduce((n,m)=>n+m.done,0)};
}
export function growthReviewText(state,kind,date,now=new Date()){
  if(!state.growthSettings?.length||!['week','month','year'].includes(kind))return '';
  const s=growthSummary(state,date,kind,now),lines=['成长计划 · '+s.start+' 至 '+addDays(s.end,-1)];
  for(const m of s.modules)lines.push(`${m.name}：实际 ${Math.floor(m.seconds/60)} 分钟${kind==='week'?` / 净专注参考 ${m.planned} 分钟 / 安排 ${m.reserved} 分钟`:''}${m.id==='english'?'（兴趣记录，不考核完成率）':''}`);
  if(kind==='week'){
    const record=growthWeek(state,date);lines.push('执行档位：'+GROWTH_MODES[record.mode]);
    for(const c of GROWTH_CHECKS)lines.push(`[${record.checks[c.id]?'x':' '}] ${c.label}`);
    if(record.sleep)lines.push('睡眠记录：'+record.sleep);
    if(record.energy)lines.push('精力与情绪：'+record.energy);
    if(record.notes)lines.push('本周成果与调整：'+record.notes);
  }
  return lines.join('\n');
}
