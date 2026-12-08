import {esc} from './task-view.js';
import {formatElapsed} from './task-model.js';
import {GROWTH_MODULES,GROWTH_MODES,GROWTH_CHECKS,ROADMAP,weekStart,addDays,growthSettings,growthWeek,growthWeekNumber,growthSchedule,growthTaskId,growthSummary} from './growth-model.js';

const hours=minutes=>`${Math.round(minutes/60*10)/10}h`;
const names=['周一','周二','周三','周四','周五','周六','周日'];
function slotAction(state,slot,today){
  const task=state.tasks.find(t=>t.id===growthTaskId(slot));
  if(task)return `<button type="button" data-growth-open="${esc(task.id)}">${task.done?'✓ 已完成':task.activeTimer?'● 正在计时':task.status==='interrupted'?'已中断 · 查看':'查看事项'}</button>`;
  if(slot.date===today)return `<button type="button" data-growth-create="${esc(slot.id)}">加入今日</button>`;
  return `<span class="growth-slot-state">${slot.date<today?'未安排执行':'到当天可加入'}</span>`;
}
export function growthToday(state,today){
  const slots=growthSchedule(state,today,today).filter(s=>s.date===today);
  if(!slots.length)return '<section class="growth-today"><b>本轮六周计划尚未开始或已经结束</b><button type="button" data-page="成长计划">查看成长计划</button></section>';
  const missing=slots.some(s=>!state.tasks.some(t=>t.id===growthTaskId(s)));
  return `<section class="growth-today"><div><small>一主 · 一副 · 一兴趣</small><h3>今天的成长安排</h3><p>${slots.map(s=>`${esc(s.start?s.start+'–'+s.end:'碎片时间')} ${esc(s.title)}${s.optional?'（可选）':''}`).join('<br>')}</p><small>英语不考核完成率；周一、三、五晚上留给休息。</small></div><div class="growth-actions"><button type="button" class="primary" data-growth-create-all ${missing?'':'disabled'}>${missing?'加入今日安排':'今日安排已加入'}</button><button type="button" data-page="成长计划">查看周计划</button></div></section>`;
}
export function growthStatsPanel(state,kind,date,now=new Date()){
  const s=growthSummary(state,date,kind,now);
  const largest=Math.max(1,...s.modules.map(m=>m.seconds));
  return `<section class="growth-statistics"><div class="section-heading"><h3>成长方向 · ${kind==='week'?'本周':kind==='month'?'本月':'本年'}实际投入</h3><small>兴趣项只记录，不排名</small></div>
    <div class="growth-module-stats">${s.modules.map(m=>`<article style="--module-color:${m.color}"><span>${m.name} <small>${m.role}</small></span><strong>${formatElapsed(m.seconds)}</strong><div class="growth-bar" role="img" aria-label="${m.name}实际用时 ${esc(formatElapsed(m.seconds))}"><span style="width:${Math.round(m.seconds/largest*100)}%"></span></div>${kind==='week'?`<small>安排 ${hours(m.reserved)} · 净专注参考 ${hours(m.planned)}</small>`:''}</article>`).join('')}</div><p class="chart-note">实际投入来自关联该成长方向的事项，按用时发生日期汇总。手动新建事项也可选择成长方向。周末休息包含在安排时长内，不计入净专注参考；实际用时只统计计时器和手动记录。</p></section>`;
}
export function growthPage(state,ui,today){
  const settings=growthSettings(state,today),monday=weekStart(ui.week||today),number=growthWeekNumber(settings,monday),record=growthWeek(state,monday),slots=growthSchedule(state,monday,today),summary=growthSummary(state,monday);
  const inRange=number>=1&&number<=6,topic=ROADMAP[number-1];
  return `<div class="growth-hero"><div><span class="growth-eyebrow">GROW AT YOUR OWN PACE</span><h2>把精力留给真正重要的事</h2><p>交易建体系，阅读练观察，英语留给兴趣。<br>单时段零切换，完成小成果，守住休息。</p></div><span class="growth-phase">${inRange?'第 '+number+' / 6 周':number<1?'等待开始':'阶段已结束'}</span></div>
    <div class="growth-principles"><span>◎ 交易：主线</span><span>◇ 阅读：副线</span><span>♫ 英语：零考核</span><span>☾ 22:30 合书</span></div>
    <section><div class="section-heading"><div><h3>本周节奏</h3><p class="chart-note">${monday} — ${addDays(monday,6)} · ${GROWTH_MODES[record.mode]} · ${inRange?'主副线已完成 '+summary.done+' / '+summary.required+' 个安排（英语不计入）':'请选择本轮计划内的周'}</p></div><div class="growth-actions"><button type="button" data-growth-week="${addDays(monday,-7)}" aria-label="计划上一周">←</button><button type="button" data-growth-week="${weekStart(today)}">本周</button><button type="button" data-growth-week="${addDays(monday,7)}" aria-label="计划下一周">→</button><button type="button" data-review-week="${monday}">打开周复盘 ↗</button></div></div>
      ${topic?`<div class="growth-week-topics">${GROWTH_MODULES.map((m,i)=>`<div><small>${m.name} · ${m.role}</small><b>${esc(topic[i])}</b></div>`).join('')}</div>`:''}
      <div class="growth-calendar">${names.map((name,i)=>{const date=addDays(monday,i),items=slots.filter(s=>s.date===date);return `<article class="growth-day ${date===today?'is-today':''}"><h4>${name}<small>${date.slice(5)}</small>${date===today?'<span>今天</span>':''}</h4>${items.map(s=>`<div class="growth-slot ${s.optional?'is-optional':''}"><small>${s.start?s.start+'–'+s.end:'碎片时间 · 15m'}${s.optional?' · 可选':''}</small><b>${esc(s.title)}</b><details><summary>执行步骤</summary><ol>${s.steps.map(text=>`<li>${esc(text)}</li>`).join('')}</ol><small>净专注参考 ${s.minutes} 分钟${s.reserved!==s.minutes?'，含休息安排 '+s.reserved+' 分钟':''}</small></details>${slotAction(state,s,today)}</div>`).join('')||'<p class="chart-note">本日无安排</p>'}${[0,2,4].includes(i)?'<div class="growth-rest">☾ 晚间休息娱乐<br><small>不补作业</small></div>':i===1||i===3?'<p class="chart-note">22:30 合书，保护睡眠</p>':'<p class="chart-note">晚间自由安排</p>'}</article>`;}).join('')}</div>
      <p class="chart-note">页面浏览不会自动创建事项。仅当天可加入今日安排；加入后可计时、补记时段、填写进度或中断。未完成计划事项保留在本周，不自动顺延。切换档位不会删除已创建的事项与用时。</p>
    </section>
    ${growthStatsPanel(state,'week',monday)}
    <section class="growth-firewall"><h3>实盘防火墙</h3><p>新概念 → 规则草稿 → 周六历史图批量验证 → 正式写入系统清单 → 下周才用于实盘。</p><small>本页跟踪学习流程与规则遵守情况；“完成学习”不等于系统验证通过。实盘核对只检查是否遵守已定规则，不以单笔盈亏评价学习。</small></section>
    ${inRange?`<section><h3>每周小成功</h3><p class="chart-note">记录具体产出，复盘时会自动带入。成果勾选由你确认，计时不会自动判定学会。</p><form id="growth-week-form"><input type="hidden" name="week" value="${monday}"><div class="growth-outcomes">${GROWTH_MODULES.map(m=>`<fieldset><legend>${m.name} · ${m.role}</legend>${GROWTH_CHECKS.filter(c=>c.module===m.id).map(c=>`<label class="check-label"><input type="checkbox" name="${c.id}" ${record.checks[c.id]?'checked':''}>${esc(c.label)}</label>`).join('')}</fieldset>`).join('')}</div>
      <div class="entry-form"><label>本周执行档位<select name="mode">${Object.entries(GROWTH_MODES).map(([id,label])=>`<option value="${id}" ${record.mode===id?'selected':''}>${label}</option>`).join('')}</select></label><label>睡眠记录<input name="sleep" maxlength="1000" value="${esc(record.sleep)}" placeholder="如：平均 7 小时，早起是否困难"></label><label>精力与情绪<input name="energy" maxlength="1000" value="${esc(record.energy)}" placeholder="如：周四晚疲惫，需要缩短阅读"></label><label class="wide">成果、笔记位置与下周调整<textarea name="notes" maxlength="5000" rows="4" placeholder="记录卡片、案例、观察问题和笔记位置；把需要调整的地方写下来">${esc(record.notes)}</textarea></label><p class="form-error wide" role="alert"></p><div class="wide"><button class="primary">保存本周成果与节奏</button><span class="saved">显式保存，便于核对</span></div></div>
      </form>${number<=2?'<p class="growth-trial">两周压力测试：优先记录起床、睡眠、身体和情绪。第二周结束后，再决定是否调整时间。</p>':''}</section>`:''}
    <section><h3>六周路线图</h3><div class="growth-roadmap">${ROADMAP.map((row,i)=>{const date=addDays(settings.startDate,i*7);return `<button type="button" data-growth-week="${date}" class="${date===monday?'active':''}"><small>W${i+1} · ${date}</small><b>${esc(row[0])}</b><span>阅读 · ${esc(row[1])}</span><span>英语 · ${esc(row[2])}</span></button>`;}).join('')}</div></section>
    <details class="growth-settings"><summary>计划设置与时间口径</summary><p class="chart-note">默认工作日晨间 05:30 开始，阅读晚间 21:30–22:30；晨间开始时间和周末四小时窗口可调整。起始日期自动对齐周一。设置更新计划模板，不改写已创建的事项和实际用时。</p><form id="growth-settings-form" class="entry-form"><label>本轮起始周<input type="date" name="startDate" required value="${settings.startDate}"></label><label>每次英语听读<select name="englishMinutes">${[60,75,90].map(n=>`<option value="${n}" ${n===settings.englishMinutes?'selected':''}>${n} 分钟</option>`).join('')}</select></label><label>工作日晨间开始<input type="time" name="weekdayStart" required max="19:30" value="${settings.weekdayStart}"></label><label>周末开始时间<input type="time" name="weekendStart" required max="18:30" value="${settings.weekendStart}"></label><p class="form-error wide" role="alert"></p><div class="wide"><button>保存计划设置</button></div></form><p class="chart-note">正常节奏下每周安排 18.5–19.5 小时，其中周末休息共 1 小时；净专注参考 17.5–18.5 小时。英语每周 2.5–3.5 小时，仅作记录。早晚时段是建议，不会强行关闭计时器。</p></details>`;
}
