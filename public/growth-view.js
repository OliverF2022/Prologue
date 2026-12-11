import {esc} from './task-view.js';
import {formatElapsed} from './task-model.js';
import {GROWTH_MODULES,GROWTH_MODES,ENGLISH_STAGES,TRADING_STAGES,weekStart,addDays,growthSettings,growthWeek,growthWeekNumber,growthPhase,growthChecksForWeek,growthSchedule,growthTaskId,growthSummary,legacyGrowthText} from './growth-model.js';

const hours=minutes=>{const h=Math.floor(minutes/60),m=minutes%60;return `${h?`${h} 小时`:''}${m?` ${m} 分钟`:h?'':'0 分钟'}`.trim();};
const names=['周一','周二','周三','周四','周五','周六','周日'];
const timeLabel=s=>s.start?s.start+'–'+s.end:`另行安排 · ${s.reserved} 分钟`;
function slotAction(state,slot,today){
  const task=state.tasks.find(t=>t.id===growthTaskId(slot));
  if(task)return `<button type="button" data-growth-open="${esc(task.id)}">${task.done?'✓ 已完成':task.activeTimer?'● 正在计时':task.status==='interrupted'?'已中断 · 查看':'查看事项'}</button>`;
  if(slot.date===today)return `<button type="button" data-growth-create="${esc(slot.id)}">${slot.optional?'自愿记录':'加入今日'}</button>`;
  return `<span class="growth-slot-state">${slot.date<today?'未安排执行':'到当天可加入'}</span>`;
}
export function growthToday(state,today){
  const slots=growthSchedule(state,today,today).filter(s=>s.date===today),core=slots.filter(s=>!s.optional),week=growthWeek(state,today);
  const missing=core.some(s=>!state.tasks.some(t=>t.id===growthTaskId(s)));
  return `<section class="growth-today"><div><small>交易 × 英语双主线 · 小说精读</small><h3>今天的成长安排</h3><p>${slots.map(s=>`${esc(timeLabel(s))} ${esc(s.title)}${s.optional?'（休闲，不考核）':''}`).join('<br>')||(week.mode==='rest'?'今天优先睡眠与恢复，不补作业。':'本轮十二周计划尚未开始或已经结束。')}</p><small>英语主线纳入完成率；周一、三、五晚上休息，22:30 合书。</small></div><div class="growth-actions"><button type="button" class="primary" data-growth-create-all ${missing?'':'disabled'}>${missing?'加入今日核心安排':core.length?'今日核心安排已加入':'今日无核心安排'}</button><button type="button" data-page="成长计划">查看周计划</button></div></section>`;
}
export function growthStatsPanel(state,kind,date,now=new Date()){
  const s=growthSummary(state,date,kind,now),largest=Math.max(1,...s.modules.map(m=>m.seconds));
  return `<section class="growth-statistics"><div class="section-heading"><h3>成长方向 · ${kind==='week'?'本周':kind==='month'?'本月':'本年'}实际投入</h3><small>核心投入与休闲阅读分开看</small></div>
    <div class="growth-module-stats">${s.modules.map(m=>`<article style="--module-color:${m.color}"><span>${m.name} <small>${m.role}</small></span><strong>${formatElapsed(m.seconds)}</strong><div class="growth-bar" role="img" aria-label="${m.name}实际用时 ${esc(formatElapsed(m.seconds))}"><span style="width:${Math.round(m.seconds/largest*100)}%"></span></div>${kind==='week'?`<small>核心安排 ${hours(m.reserved)}<br>净专注参考 ${hours(m.planned)}</small>`:''}</article>`).join('')}</div><p class="chart-note">实际用时只来自已关联事项的计时器和手动记录，包含休闲及旧版记录；参考时长不写入实际用时。英语主线计入完成率，休闲阅读与旧版英语兴趣项不计入。正常节奏核心安排 19 小时，净专注参考 17 小时 45 分钟，另有可选闲散阅读。</p></section>`;
}
function roadmap(state,settings,stages,module,week){
  return `<section><div class="section-heading"><h3>${module==='english'?'英语 8 周 · A1 → A2 初步':'交易 12 周 · 右侧交易系统 v1.1'}</h3><small>${module==='english'?'目标参考，不以计时自动判定达标':'教材 → 视觉识图 → 成文交付'}</small></div><div class="growth-roadmap">${stages.map(stage=>{
    const end=addDays(settings.startDate,(stage.to-1)*7),record=growthWeek(state,end),checked=record.checks[module==='english'?'englishStage':'tradingStage'];
    return `<button type="button" data-growth-week="${end}" class="${week>=stage.from&&week<=stage.to?'active':''}"><small>W${stage.from}–${stage.to} · ${checked?'✓ 已记录验收':'验收待记录'}</small><b>${esc(stage.title)}</b>${stage.words?`<span>累计识别词汇参考 ${stage.words}</span>`:''}<span>${esc(stage.practice)}</span><span>交付 / 验收：${esc(stage.outcome)}</span><small>打开验收周 ${end} ↗</small></button>`;
  }).join('')}</div></section>`;
}
function weekForm(state,monday,number,record){
  const checks=growthChecksForWeek(number);
  return `<section><h3>本周成果与英语进展</h3><p class="chart-note">勾选代表你确认的产出，不由计时自动判定。阶段验收在第 2、4、6、8 周记录；交易另有第 10、12 周交付。</p>
    <form id="growth-week-form"><input type="hidden" name="week" value="${monday}"><div class="growth-outcomes">${GROWTH_MODULES.map(m=>`<fieldset><legend>${m.name} · ${m.role}</legend>${checks.filter(c=>c.module===m.id).map(c=>`<label class="check-label"><input type="checkbox" name="${c.id}" ${record.checks[c.id]?'checked':''}>${esc(c.label)}</label>`).join('')}</fieldset>`).join('')}</div>
    <div class="growth-metrics-form">${[['vocabulary','累计识别词汇',10000],['newWords','本周净增词汇',10000],['listeningScore','听力样题正确率（%）',100],['readingScore','阅读样题正确率（%）',100]].map(([field,label,max])=>`<label>${label}<input type="number" name="${field}" min="0" max="${max}" step="1" value="${record[field]??''}" placeholder="选填，按实际验收"></label>`).join('')}</div>
    <p class="chart-note">词汇与样题数据由你手填。周一、三、五每天新增 20–25 词，对应每周 60–75 词；文档的 80–100 词周目标单独看实际净增，不自动补齐或强制加量。</p>
    <div class="entry-form"><label>本周执行档位<select name="mode">${Object.entries(GROWTH_MODES).map(([id,label])=>`<option value="${id}" ${record.mode===id?'selected':''}>${label}</option>`).join('')}</select></label><label>睡眠记录<input name="sleep" maxlength="1000" value="${esc(record.sleep)}" placeholder="如：平均睡眠、早起体感"></label><label>精力与情绪<input name="energy" maxlength="1000" value="${esc(record.energy)}" placeholder="记录疲惫或需要降级的信号"></label><label class="wide">成果、笔记位置与下周调整<textarea name="notes" maxlength="5000" rows="4" placeholder="规则草稿、图例、拆解笔记、听读材料与调整">${esc(record.notes)}</textarea></label><p class="form-error wide" role="alert"></p><div class="wide"><button class="primary">保存本周成果与节奏</button><span class="saved">显式保存，自动带入周复盘</span></div></div></form>
    ${record.legacy?`<details><summary>查看保留的旧版周记录</summary><pre class="growth-legacy">${esc(legacyGrowthText(record.legacy))}</pre></details>`:''}</section>`;
}
export function growthPage(state,ui,today){
  const settings=growthSettings(state,today),monday=weekStart(ui.week||today),number=growthWeekNumber(settings,monday),record=growthWeek(state,monday),slots=growthSchedule(state,monday,today),summary=growthSummary(state,monday);
  const inRange=number>=1&&number<=12,en=growthPhase(ENGLISH_STAGES,number),trade=growthPhase(TRADING_STAGES,number),ids=new Set(slots.map(growthTaskId));
  const otherTasks=state.tasks.filter(t=>t.growth&&t.growth.date>=monday&&t.growth.date<addDays(monday,7)&&!ids.has(t.id));
  return `<div class="growth-hero"><div><span class="growth-eyebrow">TWO TRACKS · ONE STEADY RHYTHM</span><h2>双主线并行，周周有交付</h2><p>英语 8 周冲刺 A2 初步，交易 12 周搭建系统。<br>小说精读周六闭环，平日阅读留给放松。</p></div><span class="growth-phase">${inRange?'第 '+number+' / 12 周':number<1?'等待开始':'本轮已结束'}</span></div>
    <div class="growth-principles"><span>♫ 英语 · 主线 8h</span><span>◎ 交易 · 主线 8h</span><span>◇ 小说精读 · 3h</span><span>☾ 22:30 合书 · 三个休息晚</span></div>
    ${inRange&&number>=8?`<section class="growth-assessment"><h3>第 8 周动态评估</h3><p>先验收听读效果，再选择第三个月的节奏。达到阶段目标后，可在下方设置切换“第 9 周起轻松维持”，每日英语 20 分钟，周一、三、五晨间改为交易回测 / 规则复盘。</p><small>当前选择：${settings.englishAfter8==='maintenance'?'第 9 周起轻松维持':'继续强化听读，尚未自动降级'}。切换不会改写已创建事项。</small></section>`:''}
    <section><div class="section-heading"><div><h3>本周节奏</h3><p class="chart-note">${monday} — ${addDays(monday,6)} · ${GROWTH_MODES[record.mode]} · ${inRange?'核心安排已完成 '+summary.done+' / '+summary.required+'（含英语，闲散阅读不计入）':'请选择本轮计划内的周'}</p></div><div class="growth-actions"><button type="button" data-growth-week="${addDays(monday,-7)}" aria-label="计划上一周">←</button><button type="button" data-growth-week="${weekStart(today)}">本周</button><button type="button" data-growth-week="${addDays(monday,7)}" aria-label="计划下一周">→</button><button type="button" data-review-week="${monday}">打开周复盘 ↗</button></div></div>
    ${inRange?`<div class="growth-week-topics"><div><small>英语 · ${number<=8?'8 周冲刺':'评估后巩固'}</small><b>${esc(en?.title||'A2 巩固与复测')}</b>${en?`<small>累计识别词汇参考 ${en.words}</small>`:''}</div><div><small>交易 · 12 周系统搭建</small><b>${esc(trade.title)}</b><small>${esc(trade.outcome)}</small></div><div><small>小说 · 周六闭环</small><b>理论章节 → 观察维度 → 短篇对照拆解</b><small>周二、四晚自由顺读，不记笔记</small></div></div>`:''}
    <div class="growth-calendar">${names.map((name,i)=>{const date=addDays(monday,i),items=slots.filter(s=>s.date===date);return `<article class="growth-day ${date===today?'is-today':''}"><h4>${name}<small>${date.slice(5)}</small>${date===today?'<span>今天</span>':''}</h4>${items.map(s=>`<div class="growth-slot ${s.optional?'is-optional':''}" style="--module-color:${GROWTH_MODULES.find(m=>m.id===s.module).color}"><small>${timeLabel(s)}${s.optional?' · 休闲可选':''}</small><b>${esc(s.title)}</b><details><summary>执行步骤</summary><ol>${s.steps.map(text=>`<li>${esc(text)}</li>`).join('')}</ol><small>净专注参考 ${s.minutes} 分钟${s.reserved!==s.minutes?'，含休息安排 '+s.reserved+' 分钟':''}</small></details>${slotAction(state,s,today)}</div>`).join('')||'<p class="chart-note">本日无核心安排，优先休息</p>'}${[0,2,4].includes(i)?'<div class="growth-rest">☾ 晚间休息娱乐<br><small>不补作业</small></div>':i===1||i===3?'<p class="chart-note">22:30 合书，保护睡眠</p>':'<p class="chart-note">晚间自由安排</p>'}</article>`;}).join('')}</div>
    <p class="chart-note">仅当天可加入事项；“加入今日核心安排”不创建闲散阅读。计划未完成不顺延；降级不会删除已建事项和时间。休息时暂停计时，建议时段不会强制关闭计时器。</p>
    ${otherTasks.length?`<details><summary>已建事项（旧版或其他档位）· ${otherTasks.length} 项</summary><div class="growth-history">${otherTasks.map(t=>`<button type="button" data-growth-open="${esc(t.id)}">${esc(t.growth.date)} · ${esc(t.title)}${t.done?' · 已完成':''}</button>`).join('')}</div></details>`:''}</section>
    ${growthStatsPanel(state,'week',monday)}
    <section class="growth-firewall"><h3>实盘防火墙</h3><p>周二概念翻译 → 周四合书识图 → 周日成文与批量验证 → 下周才执行新规则。</p><small>当周新概念和半成品想法不直接进入当天实盘；核对只看是否遵守已入库旧规则。</small><details><summary>A 股适配 · 个人计划中的待验证条款</summary><ul><li>T+1 与涨跌停：关注突破前缩量紧缩区及尾盘确认；文档拟定初始止损 6%–8%，对应缩小仓位，将单笔最大亏损约束在总资金 1% 内。</li><li>基本面双层筛选：财务排雷，加上主线板块热度与龙头联动确认。</li><li>渐进式敞口：文档拟定弱势时空仓或仅留 10%–20% 试错仓，试错出现浮盈后按阶梯加仓。</li></ul><small>作为学习规则草稿保留，验收由你在成果与复盘中记录。</small></details></section>
    ${inRange?weekForm(state,monday,number,record):''}
    ${roadmap(state,settings,ENGLISH_STAGES,'english',number)}${roadmap(state,settings,TRADING_STAGES,'trading',number)}
    <details class="growth-settings"><summary>计划设置与时间口径</summary><p class="chart-note">新版为英语 8 周、交易 12 周双主线；起始日期对齐周一。英语深度块固定两小时。设置不改写已创建事项及实际用时。</p><form id="growth-settings-form" class="entry-form"><label>本轮起始周<input type="date" name="startDate" required value="${settings.startDate}"></label><label>工作日晨间开始<input type="time" name="weekdayStart" required max="19:30" value="${settings.weekdayStart}"></label><label>周末晨间开始<input type="time" name="weekendStart" required max="18:30" value="${settings.weekendStart}"></label><label>第 8 周评估后的英语节奏<select name="englishAfter8"><option value="intensive" ${settings.englishAfter8==='intensive'?'selected':''}>继续强化听读</option><option value="maintenance" ${settings.englishAfter8==='maintenance'?'selected':''}>第 9 周起轻松维持，晨间转交易</option></select></label><p class="form-error wide" role="alert"></p><div class="wide"><button>保存计划设置</button></div></form><p class="chart-note">正常节奏：英语 8h、交易 8h、小说精读 3h，共 19h 核心安排。英语三次休息合计 30 分钟，周日交易休息 30 分钟，周六阅读休息 15 分钟，净专注参考 17h45m。周二、四晚闲散阅读另计，不考核；周六英语 1h 单独择时。英语维持或周档位改变后，以上方动态汇总为准。</p></details>`;
}
