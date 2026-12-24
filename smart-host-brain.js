/* Smart Host Brain: deterministic, lightweight event arbitration for mobile LIVE. */
(function(root){
 'use strict';
 const mission='Membangun DudiFamily: membuat penonton baru tertarik, mengajak mereka bermain tebak kata, memperkuat interaksi komunitas, mendorong follow dan Fan Club secara wajar, serta membuat penonton ingin kembali.';
 const strategies={
  intro:{goal:'menarik penonton baru dan menjelaskan permainan',cta:'ajak penonton ikut menebak kata dan follow bila menikmati LIVE'},
  join:{goal:'membuat penonton baru merasa disambut dan segera ikut bermain',cta:'ajak menyebut tebakan melalui komentar'},
  follow:{goal:'menguatkan hubungan dengan anggota baru komunitas',cta:'ucapkan terima kasih dan ajak ikut permainan'},
  share:{goal:'memperluas jangkauan DudiFamily',cta:'apresiasi share dan sambut teman yang datang'},
  comment:{goal:'membangun percakapan yang relevan dan mengarahkan ke permainan',cta:'tanggapi isi komentar singkat lalu ajak ikut tebak kata'},
  gift:{goal:'mengapresiasi dukungan tanpa mengalihkan fokus dari permainan',cta:'ucapkan terima kasih dengan hangat lalu ajak lanjut bermain'},
  like:{goal:'mengapresiasi dukungan dan menjaga suasana LIVE',cta:'ajak tap-tap layar secara santai tanpa mengulang terus-menerus'}
 };
 function plan(kind,context={}){const item=strategies[kind]||strategies.intro;return {mission,goal:item.goal,cta:item.cta,viewer:String(context.viewer||'').slice(0,40),comment:kind==='comment'?String(context.comment||'').slice(0,240):'',returning:!!context.returning};}
 function compose(kind,context={}){
  const viewer=String(context.viewer||'teman').trim().slice(0,24)||'teman';
  const lines={
   intro:'Selamat datang di Word Wheel LIVE! Di sini kita bermain tebak kata sambil membangun DudiFamily. Yuk ikut menebak, tap-tap layar, dan D-Fan ramaikan dengan love orange serta Popular!',
   join:'Halo '+viewer+', selamat datang di DudiFamily! Yuk ikut tebak kata lewat komentar. Semoga betah bermain dan mampir lagi di LIVE berikutnya!',
   follow:'Terima kasih sudah follow, '+viewer+'! Sekarang kamu bagian dari DudiFamily. Yuk terus ikut tebak kata dan kembali bermain bersama kami!',
   share:'Terima kasih sudah membagikan LIVE ini, '+viewer+'! Bantu teman-teman baru menemukan DudiFamily dan ajak mereka ikut tebak kata!',
   comment:'Makasih sudah ikut ngobrol, '+viewer+'! Komentarmu meramaikan DudiFamily. Yuk lanjut ikut menebak kata bersama!',
   gift:'Terima kasih atas dukungannya, '+viewer+'! Dukunganmu membantu DudiFamily terus tumbuh. Yuk kita lanjut seru-seruan tebak kata!',
   like:'Terima kasih untuk tap-tap dan like kalian! Dukungan kecil ini membantu LIVE menjangkau teman baru. Yuk tetap ramaikan tebak kata bersama!'
  };
  if(kind==='join'&&context.returning)return 'Senang kamu datang lagi, '+viewer+'! DudiFamily selalu terbuka. Yuk lanjut tebak kata dan ajak teman ikut bermain!';
  return lines[kind]||lines.intro;
 }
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
 root.WWSmartHostBrain={decide,commit,rank,queuePriority,plan,compose,reset};
})(typeof window!=='undefined'?window:globalThis);
