import {normalizeTask} from './task-model.js';

// Three-way merge: unchanged records follow the server; independent records combine.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const clone=value=>structuredClone(value);
export class StateConflict extends Error {
  constructor(message,code='STATE_CONFLICT'){super(message);this.code=code;}
}
function mergeRecords(base,local,remote,key,label){
  const b=new Map(base.map(x=>[key(x),x])),l=new Map(local.map(x=>[key(x),x])),r=new Map(remote.map(x=>[key(x),x]));
  const result=[];
  for(const id of new Set([...r.keys(),...l.keys(),...b.keys()])){
    const before=b.get(id),mine=l.get(id),theirs=r.get(id);
    let value;
    if(same(mine,before))value=theirs;
    else if(same(theirs,before)||same(mine,theirs))value=mine;
    else throw new StateConflict(`另一标签页也修改了同一${label}，本页修改已保留，请先核对最新记录`);
    if(value!==undefined)result.push(clone(value));
  }
  return result;
}
export function mergeState(base,local,remote){
  if(base.generation!==remote.generation||local.generation!==remote.generation)
    throw new StateConflict('记录已重新初始化，本页修改已保留，请载入最新数据','GENERATION_CONFLICT');
  return {...clone(remote),
    tasks:mergeRecords(base.tasks,local.tasks,remote.tasks,x=>x.id,'事项'),
    reviews:mergeRecords(base.reviews,local.reviews,remote.reviews,x=>x.id,'复盘'),
    categories:mergeRecords(base.categories,local.categories,remote.categories,x=>x,'类型'),
    subtypes:mergeRecords(base.subtypes||[],local.subtypes||[],remote.subtypes||[],x=>JSON.stringify([x.category,x.name]),'子类型'),
    ...Object.fromEntries(['growthSettings','growthWeeks'].filter(name=>base[name]||local[name]||remote[name]).map(name=>[name,mergeRecords(base[name]||[],local[name]||[],remote[name]||[],x=>x.id,name==='growthSettings'?'计划设置':'计划周记录')]))};
}

export function createStateClient(initial,{url,fetcher=fetch,onState=()=>{},onConflict=()=>{},onSaved=()=>{}}){
  let confirmed=clone(initial),projected=clone(initial),tail=Promise.resolve(),pending=0,blocked=!Number.isSafeInteger(initial.revision),refreshSequence=0;
  async function latest(){const response=await fetcher(url);if(!response.ok)throw Error('读取最新记录失败，请重试');return response.json();}
  function save(next){
    if(blocked){
      projected=clone(next);const error=new StateConflict('本页版本过旧或存在保存冲突，修改已保留，请先核对并载入最新数据');
      onConflict(error,{base:clone(confirmed),local:clone(projected)});return Promise.reject(error);
    }
    const base=clone(projected),desired=clone(next);projected=clone(desired);pending++;refreshSequence++;
    const request=tail.then(async()=>{
      let candidate=mergeState(base,desired,confirmed);
      for(let attempt=0;attempt<5;attempt++){
        candidate.revision=confirmed.revision;
        const response=await fetcher(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(candidate)});
        const result=await response.json().catch(()=>({}));
        if(response.ok){
          confirmed=clone(result);
          // Preserve newer queued local edits while adding remote records to the UI.
          projected=mergeState(desired,projected,confirmed);
          onState(clone(projected));onSaved(confirmed.revision);return clone(projected);
        }
        if(response.status===409&&result.code==='REVISION_CONFLICT'){
          const remote=result.state||await latest();
          candidate=mergeState(confirmed,candidate,remote);confirmed=clone(remote);continue;
        }
        throw new StateConflict(result.error||'保存失败，请重试',result.code||'SAVE_FAILED');
      }
      throw new StateConflict('其他标签页持续更新，本页修改已保留，请稍后核对重试');
    }).catch(error=>{
      blocked=true;onConflict(error,{base:clone(confirmed),local:clone(projected)});throw error;
    }).finally(()=>{pending--});
    // A failed write blocks later queued snapshots; they must never overwrite it.
    tail=request;tail.catch(()=>{});return request;
  }
  async function refresh(accept=()=>true){
    if(pending||blocked||!accept())return false;
    const sequence=++refreshSequence,current=await latest();
    if(sequence!==refreshSequence||pending||blocked||!accept())return false;
    if(current.generation===confirmed.generation&&current.revision<confirmed.revision)return false;
    if(current.generation===confirmed.generation&&current.revision===confirmed.revision)return false;
    confirmed=clone(current);projected=clone(current);onState(clone(current));return true;
  }
  return {save,refresh,get pending(){return pending},get blocked(){return blocked},get snapshot(){return clone(confirmed)}};
}

const canonical=value=>value&&typeof value==='object'
  ?Array.isArray(value)?value.map(canonical):Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]))
  :value;
const equivalent=(a,b)=>same(canonical(a),canonical(b));
function recoveryTask(task){
  // These two totals are derived from the canonical time records, not user edits.
  const {minutes,timeEntries,...record}=normalizeTask(task);return record;
}
function timerChangesCovered(base,local,remote){
  const before=new Map(base.sessions.map(s=>[s.id,s])),mine=new Map(local.sessions.map(s=>[s.id,s])),theirs=new Map(remote.sessions.map(s=>[s.id,s]));
  for(const id of new Set([...before.keys(),...mine.keys()])){
    const b=before.get(id),l=mine.get(id),r=theirs.get(id);
    if(equivalent(b,l)||equivalent(l,r))continue;
    // Retrying completion/stop closes the same running timer a little later.
    // Only a newly closed timer may be covered by an extended server interval;
    // existing interval edits and manual entries must still be reviewed.
    if(!b&&l&&r&&base.activeTimer===l.start&&id==='timer-'+l.start&&l.source==='timer'
      &&equivalent({...l,end:null},{...r,end:null})
      &&Number.isFinite(Date.parse(l.end))&&Date.parse(r.end)>=Date.parse(l.end))continue;
    return false;
  }
  return true;
}

// Classify historical recovery data without applying it or deleting any snapshot.
export function recoveryStatus(backup,current){
  try{
    const {base,local}=backup;
    if(!base||!local||!current||!base.generation||base.generation!==local.generation||base.generation!==current.generation)return 'pending';
    let changed=false;
    for(const name of ['tasks','reviews','categories','subtypes','growthSettings','growthWeeks']){
      const records=state=>{
        const values=state[name]??(['subtypes','growthSettings','growthWeeks'].includes(name)?[]:null);
        if(!Array.isArray(values))throw Error('Invalid recovery collection');
        const map=new Map(values.map(raw=>{
          const value=name==='tasks'?recoveryTask(raw):raw;
          const key=['tasks','reviews','growthSettings','growthWeeks'].includes(name)?value.id:JSON.stringify(canonical(value));
          if(typeof key!=='string'||!key)throw Error('Invalid recovery record');
          return [key,value];
        }));
        if(map.size!==values.length)throw Error('Duplicate recovery records');
        return map;
      };
      const b=records(base),l=records(local),r=records(current);
      for(const id of new Set([...b.keys(),...l.keys()])){
        const before=b.get(id),mine=l.get(id),theirs=r.get(id);
        if(equivalent(before,mine))continue;
        changed=true;
        if(equivalent(mine,theirs))continue;
        if(!before||!mine||!theirs)return 'pending';
        for(const field of new Set([...Object.keys(before),...Object.keys(mine)])){
          if(equivalent(before[field],mine[field])||equivalent(mine[field],theirs[field]))continue;
          if(name==='tasks'&&field==='sessions'&&timerChangesCovered(before,mine,theirs))continue;
          return 'pending';
        }
      }
    }
    return changed?'covered':'unchanged';
  }catch{return 'pending';}
}
