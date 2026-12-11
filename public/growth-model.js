import {isDate,localDay,periodBounds,taskFromFields,rememberSubtype,stopTimer} from './task-model.js';

export const PLAN_VERSION=2;
export const GROWTH_MODULES=[
  {id:'english',name:'英语听读',role:'主线 · 8 周',subtype:'英语听读',color:'#7193ac'},
  {id:'trading',name:'交易学习',role:'主线 · 12 周',subtype:'交易研究',color:'#657d58'},
  {id:'reading',name:'小说阅读',role:'周六精读 · 平日休闲',subtype:'小说阅读',color:'#ae8257'},
];
export const GROWTH_MODES={normal:'正常双主线',keepWarm:'降级：仅英语保温 20 分钟',rest:'休息：优先睡眠'};
const LEGACY_MODES={normal:'正常节奏',noEnglish:'暂缓英语',mainOnly:'只保主线'};
const LEGACY_CHECKS=['rules','cases','firewall','concept','details','stories','listening'];
const LEGACY_LABELS={rules:'核心模块与书面规则定稿',cases:'新增历史图案例',firewall:'新规则隔周执行',concept:'叙事维度概念卡片',details:'小说写作细节观察',stories:'趣味故事或音频听读',listening:'周末旧音频泛听'};
export function legacyGrowthText(record){
  return ['旧版周记录 · '+record.id,'原执行档位：'+(LEGACY_MODES[record.mode]||record.mode),
    ...Object.entries(record.checks||{}).map(([key,value])=>`[${value?'x':' '}] ${LEGACY_LABELS[key]||'成果记录'}`),
    record.sleep?'睡眠：'+record.sleep:'',record.energy?'精力：'+record.energy:'',record.notes?'原笔记：'+record.notes:''].filter(Boolean).join('\n');
}
export const ENGLISH_STAGES=[
  {from:1,to:2,words:'600–700',title:'A1 分级对话 / 极简读物',practice:'跑通四步听读，熟悉一般现在时与过去时',outcome:'脱稿听懂慢速日常短对话 80% 以上大意'},
  {from:3,to:4,words:'800–950',title:'A1 向 A2 过渡',practice:'适应连读、弱读与高频短语动词',outcome:'无查词顺读约 300 词的 A1 完整故事'},
  {from:5,to:6,words:'1,000–1,200',title:'A2 分级读物',practice:'攻克复合句听读；可选书虫 1–2 级材料',outcome:'A2 短篇音频第二遍盲听抓住主干细节'},
  {from:7,to:8,words:'1,200–1,400',title:'A2 标准材料 + 样题',practice:'打磨速度与流畅度',outcome:'KET（A2）阅读与听力样题正确率达到 65%–70%+'},
];
export const TRADING_STAGES=[
  {from:1,to:2,title:'《魔法师 1》上篇',practice:'生命周期与 8 条趋势模板；翻 40+ 只历史 K 线，区分四个阶段',outcome:'第 1 章《选股过滤与市场环境清单》'},
  {from:3,to:4,title:'《魔法师 1》下篇',practice:'VCP、枢轴点与排雷；20+ 张标准 VCP 图和 10+ 张假突破反例',outcome:'第 2 章《标准入场条件与图表对照册》'},
  {from:5,to:6,title:'《魔法师 2》上篇',practice:'风险优先、止损与渐进敞口；演练以损定仓',outcome:'算仓表 + 第 3 章《止损与仓位规则》'},
  {from:7,to:8,title:'《魔法师 2》下篇',practice:'逢强 / 逢弱卖出与复盘统计；改写为机械触发语句',outcome:'一页纸《右侧交易系统 v1.0 清单》'},
  {from:9,to:10,title:'《魔法师 3》专题跳读',practice:'校准参数与分歧点；按 v1.0 盲测 50 笔历史走势',outcome:'《50 笔历史回测统计表》与漏洞修补'},
  {from:11,to:12,title:'极小仓位试跑 + 心理问答拆解',practice:'记录知行不一卡点；观察规则合规率',outcome:'《偏差复盘》与《交易系统 v1.1》定稿'},
];
export const GROWTH_CHECKS=[
  {id:'englishRoutine',module:'english',label:'完成本周四步听读精练，并用脱稿盲听验收'},
  {id:'englishKeep',module:'english',label:'非英语深度日完成词卡与旧音频保温'},
  {id:'ruleDraft',module:'trading',label:'将教材原则翻译为“条件 A+B → 动作 C”的规则草稿'},
  {id:'visualCases',module:'trading',label:'合书识图，归档标准正例与失败反例并标注位置'},
  {id:'firewall',module:'trading',label:'周日完成成文和历史图验证，新规则下周再执行'},
  {id:'readingClose',module:'reading',label:'周六提炼 2–3 个观察维度，完成短篇对照拆解笔记'},
];
export const weekStart=date=>periodBounds('week',date)[0];
export function addDays(date,days){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+days);return localDay(d);}
const daysBetween=(a,b)=>(Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000;
export function defaultGrowthSettings(today=localDay()){return {id:'main',planVersion:PLAN_VERSION,startDate:weekStart(today),englishMinutes:120,weekdayStart:'05:30',weekendStart:'05:30',englishAfter8:'intensive'};}
export function growthSettings(state,today=localDay()){
  return {...defaultGrowthSettings(today),...state.growthSettings?.[0],planVersion:PLAN_VERSION,englishMinutes:120};
}
export function growthWeek(state,date){
  const stored=state.growthWeeks?.find(w=>w.id===weekStart(date));
  return {id:weekStart(date),mode:'normal',checks:{},notes:'',energy:'',sleep:'',...stored,
    mode:stored?.planVersion===PLAN_VERSION?stored.mode:'normal',checks:stored?.planVersion===PLAN_VERSION?stored.checks:{},
    legacy:stored&&stored.planVersion!==PLAN_VERSION?stored:stored?.previousPlan||null};
}
export function growthWeekNumber(settings,date){return Math.floor(daysBetween(weekStart(date),settings.startDate)/7)+1;}
export function growthPhase(stages,week){return stages.find(s=>week>=s.from&&week<=s.to);}
export function growthChecksForWeek(week){
  return [...GROWTH_CHECKS,...ENGLISH_STAGES.filter(s=>s.to===week).map(s=>({id:'englishStage',module:'english',label:'阶段验收：'+s.outcome})),
    ...TRADING_STAGES.filter(s=>s.to===week).map(s=>({id:'tradingStage',module:'trading',label:'阶段交付：'+s.outcome}))];
}
const clockMinutes=text=>Number(text.slice(0,2))*60+Number(text.slice(3));
export const clockAt=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');

export function growthSchedule(state,date,today=localDay()){
  const settings=growthSettings(state,today),monday=weekStart(date),week=growthWeekNumber(settings,monday),mode=growthWeek(state,monday).mode;
  if(week<1||week>12||mode==='rest')return [];
  const result=[],maintenance=week>8&&settings.englishAfter8==='maintenance';
  const english=growthPhase(ENGLISH_STAGES,week),trading=growthPhase(TRADING_STAGES,week);
  function slot(day,id,module,start,minutes,reserved,title,steps,optional=false){
    result.push({id:'v2-'+id,date:addDays(monday,day),module,week,optional,start,
      end:start?clockAt(clockMinutes(start)+reserved):null,minutes,reserved,title,steps});
  }
  const warm=day=>slot(day,'warm','english',null,20,20,maintenance?'轻松泛听泛读 · 20 分钟':'词卡复习 + 旧音频保温',['音频 + 英文例句 → 识别中文大意','复听旧音频，优先保住睡眠，不补作业']);
  if(mode==='keepWarm'){for(let d=0;d<7;d++)warm(d);return result;}
  for(const d of [0,2,4]){
    if(maintenance){
      slot(d,'replay','trading',settings.weekdayStart,120,120,'交易回测 / 规则合规复盘',[trading.practice,'复用英语降负后释放的晨间时间']);warm(d);
    }else slot(d,'english-deep','english',settings.weekdayStart,110,120,'高频词 + 四步听读精练',[
      '30 分钟：复习旧词 + 学 20–25 个新词，音频 / 英文例句 → 2 秒识别中文大意',
      '60 分钟：盲听抓大意 → 看文本精读 → 边听边看 2 遍 → 脱稿盲听验收',
      '材料：'+(english?english.title+'；'+english.practice:'A2 巩固与复测；第 8 周评估后再决定是否降负'),
      '休息 10 分钟，离开桌面活动','20 分钟：简单材料流畅泛读 / 旧音频复听','纯听读，不考核拼写和口语；材料生词率参考 5%–10%']);
  }
  slot(1,'draft','trading',settings.weekdayStart,120,120,'《魔法师》概念翻译 + 规则草稿',['精读 2–3 章：'+trading.title,'不摘抄金句，将原则写成“如果满足条件 A+B，则执行动作 C”']);
  slot(3,'visual','trading',settings.weekdayStart,120,120,'合书翻历史图 + 截图入库',['合上教材，翻看 20–30 张历史走势图','筛出标准正例与失败反例，截图标注枢轴点与止损位',trading.practice]);
  for(const d of [1,3,6])warm(d);
  for(const d of [1,3])slot(d,'leisure','reading','21:30',60,60,'闲散阅读 · 只享受故事',['自由顺读，不记笔记，不考核进度','22:30 准时合书；不计入核心 19 小时'],true);
  slot(5,'reading-close','reading',settings.weekendStart,165,180,'《小说面面观》精读闭环',['90 分钟：精读一个章节，提炼 2–3 个观察维度','休息 15 分钟','75 分钟：拿 1–2 篇短篇对照拆解，写出笔记；当场结项']);
  if(maintenance)warm(5);
  else slot(5,'english-review','english',null,60,60,'英语周复盘 / 泛听',['清空本周难词，重听本周 3 篇精练音频','用 1 篇新短文验收听读，记录结果']);
  slot(6,'trading-close','trading',settings.weekendStart,210,240,'规则成文 + 边界反例 + 实盘核对',['90 分钟：结合周四截图，将条款正式写入系统说明书','休息 15 分钟','90 分钟：补齐章节，寻找规则失效的边界反例与过滤条件','休息 15 分钟','30 分钟：仅核对是否遵守已入库旧规则，不以单笔盈亏论对错']);
  return result.sort((a,b)=>a.date.localeCompare(b.date)||(a.start||'24:00').localeCompare(b.start||'24:00'));
}
export const growthTaskId=slot=>'growth:'+slot.date+':'+slot.id;
export function addGrowthTasks(state,date,slotId=null,today=localDay()){
  if(date!==today)throw Error('只能把今天的安排加入今日事项，不预建未来任务或补建历史任务');
  const slots=growthSchedule(state,date,today).filter(s=>s.date===date&&(slotId?s.id===slotId:!s.optional));
  if(!slots.length)throw Error('该日没有可加入的核心安排，请检查起始周和执行档位');
  const next=structuredClone(state);
  if(!next.categories.includes('学习'))next.categories.push('学习');
  for(const slot of slots){
    const id=growthTaskId(slot),module=GROWTH_MODULES.find(m=>m.id===slot.module);
    if(next.tasks.some(t=>t.id===id))continue;
    const task=taskFromFields({title:module.name+' · '+slot.title,category:'学习',subtype:module.subtype,kind:'task'},{id},today);
    next.tasks.push({...task,rollover:false,growthModule:slot.module,growthPlanVersion:PLAN_VERSION,
      growth:{planVersion:PLAN_VERSION,date:slot.date,slotId:slot.id,week:slot.week,plannedMinutes:slot.minutes,optional:slot.optional}});
    rememberSubtype(next,'学习',module.subtype);
  }
  return next;
}
export function saveGrowthSettings(state,fields,today=localDay()){
  if(!isDate(fields.startDate))throw Error('请选择有效起始日期');
  const next=structuredClone(state),old=growthSettings(state,today);
  next.growthSettings=[{id:'main',planVersion:PLAN_VERSION,startDate:weekStart(fields.startDate),englishMinutes:120,
    weekdayStart:fields.weekdayStart||old.weekdayStart,weekendStart:fields.weekendStart||old.weekendStart,englishAfter8:fields.englishAfter8||old.englishAfter8}];
  const newStart=next.growthSettings[0].startDate;
  if(next.tasks.some(t=>t.growth)&&old.startDate!==newStart&&(today<addDays(old.startDate,84)||newStart<addDays(old.startDate,84)))throw Error('已有计划事项，本轮十二周结束后才可开始新一轮；现有记录不会清除');
  validateGrowthState(next);return next;
}
const metric=value=>value==null||value===''?null:Number(value);
export function saveGrowthWeek(state,date,fields){
  const next=structuredClone(state),id=weekStart(date),previous=next.growthWeeks?.find(w=>w.id===id),week=growthWeekNumber(growthSettings(state),date),checks={};
  for(const c of growthChecksForWeek(week))checks[c.id]=Boolean(fields[c.id]);
  const record={id,planVersion:PLAN_VERSION,mode:fields.mode,checks,notes:fields.notes||'',energy:fields.energy||'',sleep:fields.sleep||'',
    vocabulary:metric(fields.vocabulary),newWords:metric(fields.newWords),listeningScore:metric(fields.listeningScore),readingScore:metric(fields.readingScore)};
  if(previous?.planVersion!==PLAN_VERSION&&previous)record.previousPlan=previous;
  else if(previous?.previousPlan)record.previousPlan=previous.previousPlan;
  next.growthWeeks=(next.growthWeeks||[]).filter(w=>w.id!==id);next.growthWeeks.push(record);
  validateGrowthState(next);return next;
}
export function validateGrowthState(state){
  if(state.growthSettings!==undefined){
    if(!Array.isArray(state.growthSettings)||state.growthSettings.length>1)throw Error('成长计划配置无效');
    for(const s of state.growthSettings){
      const v2=s.planVersion===PLAN_VERSION;
      if(s.id!=='main'||!isDate(s.startDate)||s.startDate!==weekStart(s.startDate)||(v2?s.englishMinutes!==120:![60,75,90].includes(s.englishMinutes))
        ||(s.planVersion!==undefined&&s.planVersion!==PLAN_VERSION)||(v2&&!['intensive','maintenance'].includes(s.englishAfter8))
        ||typeof s.weekendStart!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.weekendStart)||clockMinutes(s.weekendStart)>1110
        ||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.weekdayStart??'05:30')||clockMinutes(s.weekdayStart??'05:30')>1170)throw Error('成长计划日期或时间无效；周末四小时须在 22:30 前结束');
    }
  }
  if(state.growthWeeks!==undefined){
    if(!Array.isArray(state.growthWeeks)||new Set(state.growthWeeks.map(w=>w.id)).size!==state.growthWeeks.length)throw Error('成长计划周记录无效');
    for(const w of state.growthWeeks){
      const v2=w.planVersion===PLAN_VERSION,keys=v2?[...GROWTH_CHECKS.map(c=>c.id),'englishStage','tradingStage']:LEGACY_CHECKS;
      if(!isDate(w.id)||weekStart(w.id)!==w.id||!Object.hasOwn(v2?GROWTH_MODES:LEGACY_MODES,w.mode)||!w.checks||typeof w.checks!=='object'||Array.isArray(w.checks)
        ||(w.planVersion!==undefined&&w.planVersion!==PLAN_VERSION)||Object.entries(w.checks).some(([k,v])=>!keys.includes(k)||typeof v!=='boolean')
        ||typeof w.notes!=='string'||w.notes.length>5000||typeof w.energy!=='string'||w.energy.length>1000||typeof w.sleep!=='string'||w.sleep.length>1000)throw Error('成长计划周记录字段无效');
      for(const [field,max] of [['vocabulary',10000],['newWords',10000],['listeningScore',100],['readingScore',100]]){
        if(w[field]!=null&&(!Number.isInteger(w[field])||w[field]<0||w[field]>max))throw Error('英语进展数值无效');
      }
    }
  }
  for(const t of state.tasks||[]){
    if(t.growthModule&&!GROWTH_MODULES.some(m=>m.id===t.growthModule))throw Error('无效成长方向');
    if(t.growthPlanVersion!==undefined&&t.growthPlanVersion!==PLAN_VERSION)throw Error('成长计划版本无效');
    if(t.growth){
      const g=t.growth;
      if(!isDate(g.date)||typeof g.slotId!=='string'||!g.slotId||!GROWTH_MODULES.some(m=>m.id===t.growthModule)
        ||t.id!==growthTaskId({date:g.date,id:g.slotId})||!Number.isInteger(g.week)||g.week<1||g.week>(g.planVersion===PLAN_VERSION?12:6)
        ||(g.planVersion!==undefined&&g.planVersion!==PLAN_VERSION)||!Number.isInteger(g.plannedMinutes)||g.plannedMinutes<=0||typeof g.optional!=='boolean')throw Error('计划事项关联无效');
    }
  }
}
export function assertGrowthUpgrade(current,next){
  for(const field of ['growthSettings','growthWeeks']){
    for(const record of current[field]||[]){
      if(record.planVersion!==PLAN_VERSION)continue;
      const proposed=next[field]?.find(r=>r.id===record.id);
      if(!proposed||proposed.planVersion!==PLAN_VERSION){
        const error=Error('成长计划已升级为双主线，请刷新旧标签页后再保存；当前修改已保留');
        error.status=409;error.code='CLIENT_UPGRADE_REQUIRED';throw error;
      }
    }
  }
}
export function growthSummary(state,date,kind='week',now=new Date()){
  const [start,end]=periodBounds(kind,date),slots=kind==='week'?growthSchedule(state,date,localDay(now)):[],core=slots.filter(s=>!s.optional);
  const modules=GROWTH_MODULES.map(module=>{
    const planned=core.filter(s=>s.module===module.id),tasks=state.tasks.filter(t=>t.growthModule===module.id);
    const seconds=tasks.reduce((sum,t)=>sum+stopTimer(t,now).timeEntries.filter(e=>e.date>=start&&e.date<end).reduce((n,e)=>n+e.seconds,0),0);
    return {...module,seconds,reserved:planned.reduce((n,s)=>n+s.reserved,0),planned:planned.reduce((n,s)=>n+s.minutes,0),done:planned.filter(s=>tasks.some(t=>t.id===growthTaskId(s)&&t.done)).length,count:planned.length};
  });
  return {start,end,modules,required:core.length,done:core.filter(s=>state.tasks.some(t=>t.id===growthTaskId(s)&&t.done)).length};
}
export function growthReviewText(state,kind,date,now=new Date()){
  if(!state.growthSettings?.length||!['week','month','year'].includes(kind))return '';
  const s=growthSummary(state,date,kind,now),lines=['成长计划 · 双主线 · '+s.start+' 至 '+addDays(s.end,-1)];
  for(const m of s.modules)lines.push(`${m.name}：实际 ${Math.floor(m.seconds/60)} 分钟${kind==='week'?` / 净专注参考 ${m.planned} 分钟 / 核心安排 ${m.reserved} 分钟`:''}`);
  if(kind==='week'){
    const record=growthWeek(state,date),week=growthWeekNumber(growthSettings(state),date),en=growthPhase(ENGLISH_STAGES,week),trade=growthPhase(TRADING_STAGES,week);
    lines.push('执行档位：'+GROWTH_MODES[record.mode]);
    if(en)lines.push('英语阶段：'+en.title+'；累计识别词汇参考 '+en.words+'；验收：'+en.outcome);
    if(trade)lines.push('交易阶段：'+trade.title+'；交付：'+trade.outcome);
    for(const c of growthChecksForWeek(week))lines.push(`[${record.checks[c.id]?'x':' '}] ${c.label}`);
    for(const [field,label] of [['vocabulary','累计识别词汇'],['newWords','本周净增词汇'],['listeningScore','听力样题正确率（%）'],['readingScore','阅读样题正确率（%）']])if(record[field]!=null)lines.push(label+'：'+record[field]);
    if(record.sleep)lines.push('睡眠记录：'+record.sleep);
    if(record.energy)lines.push('精力与情绪：'+record.energy);
    if(record.notes)lines.push('本周成果与调整：'+record.notes);
    if(record.legacy)lines.push(legacyGrowthText(record.legacy));
  }
  return lines.join('\n');
}
