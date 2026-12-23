/* Smart Host Brain: deterministic, lightweight event arbitration for mobile LIVE. */
(function(root){
 'use strict';
 const ranks={intro:90,gift:85,follow:75,join:65,share:55,comment:25,like:15};
 const cooldowns={intro:0,gift:2500,follow:6000,join:5000,share:6000,comment:12000,like:12000};
 const lastAccepted=new Map();
 let lastAnyAccepted=0;
 function rank(kind){return ranks[kind]||10;}
 function decide(kind,now){
  const time=Number.isFinite(now)?now:Date.now();
  const wait=Math.max(4500,cooldowns[kind]??5000);
  const last=lastAccepted.get(kind)||0;
  const globalRemaining=lastAnyAccepted?4500-(time-lastAnyAccepted):0;
  const kindRemaining=last?wait-(time-last):0;
  const retryAfter=Math.max(globalRemaining,kindRemaining);
  if(retryAfter>0)return {speak:false,priority:rank(kind),reason:globalRemaining>=kindRemaining?'host-global-cooldown':'kind-cooldown',retryAfter};
  return {speak:true,priority:rank(kind),reason:'eligible',retryAfter:0};
 }
 function commit(kind,now){const time=Number.isFinite(now)?now:Date.now();lastAccepted.set(kind,time);lastAnyAccepted=time;}
 function queuePriority(job){
  if(job&&job.profile==='test')return 1000;
  if(job&&job.profile==='host')return 100+(job.priority||rank(job.eventKind));
  if(job&&job.profile==='hype')return 50;
  return 10;
 }
 function reset(){lastAccepted.clear();lastAnyAccepted=0;}
 root.WWSmartHostBrain={decide,commit,rank,queuePriority,reset};
})(typeof window!=='undefined'?window:globalThis);
