const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const start = html.indexOf("const WW_LEVEL_SYNC_ENDPOINT=");
const end = html.indexOf("\n\nlet wwAudio=", start);
assert.ok(start >= 0 && end > start, 'shared level sync helpers must exist');
const source = html.slice(start, end) + '\nthis.levelApi={wwReadLocalLevel,wwSaveSharedLevel,wwLoadSharedLevel};\nthis.setLevelTouched=value=>{wwLevelTouched=value;};';

function harness({local = null, fetchImpl = async () => ({ok:true,json:async()=>({levelIndex:0,updatedAt:null})})} = {}) {
  const values = new Map();
  if (local !== null) values.set('wwLevelIndex', local);
  const context = {
    levels: Array.from({length:200}, (_,i)=>({id:i})),
    levelIndex: 0,
    wwLevelTouched: false,
    wwLevelSaveChain: Promise.resolve(),
    localStorage: {
      getItem:key=>values.has(key)?values.get(key):null,
      setItem:(key,value)=>values.set(key,String(value))
    },
    fetch: fetchImpl,
    render(){this.renderCount=(this.renderCount||0)+1;},
    $(){return {textContent:''};},
    Date,
    console
  };
  vm.createContext(context);
  new vm.Script(source).runInContext(context);
  return {context,values,api:context.levelApi};
}

(async()=>{
  const legacy=harness({local:'17'});
  assert.deepEqual({...legacy.api.wwReadLocalLevel()},{levelIndex:17,updatedAt:0},'legacy numeric local save remains readable');

  let posted=null;
  const saving=harness({fetchImpl:async(_url,options)=>{posted=JSON.parse(options.body);return {ok:true};}});
  await saving.api.wwSaveSharedLevel(23);
  assert.equal(posted.levelIndex,23,'cloud receives the selected level');
  const saved=JSON.parse(saving.values.get('wwLevelIndex'));
  assert.equal(saved.levelIndex,23,'local backup is persisted before cloud completes');
  assert.ok(saved.updatedAt>0,'local backup carries a timestamp');

  const localNewer=harness({
    local:JSON.stringify({levelIndex:41,updatedAt:Date.now()+60000}),
    fetchImpl:async()=>({ok:true,json:async()=>({levelIndex:12,updatedAt:new Date(Date.now()-60000).toISOString()})})
  });
  await localNewer.api.wwLoadSharedLevel();
  assert.equal(localNewer.context.levelIndex,41,'newer local progress must win over stale cloud data');

  const cloudFail=harness({
    local:JSON.stringify({levelIndex:55,updatedAt:Date.now()}),
    fetchImpl:async()=>{throw new Error('offline');}
  });
  await cloudFail.api.wwLoadSharedLevel();
  assert.equal(cloudFail.context.levelIndex,55,'local progress restores when cloud is offline');

  const untouched=harness({
    local:JSON.stringify({levelIndex:33,updatedAt:Date.now()+60000}),
    fetchImpl:async()=>({ok:true,json:async()=>({levelIndex:7,updatedAt:new Date().toISOString()})})
  });
  untouched.context.setLevelTouched(true);
  await untouched.api.wwLoadSharedLevel();
  assert.equal(untouched.context.levelIndex,0,'late cloud response must not overwrite a user-touched level');

  console.log('Level progress local backup, timestamp conflict, offline restore, and touched-state tests: PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
