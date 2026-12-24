import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from "tiktok-live-connector";

const app = express();
// GitHub Pages frontend may call this API from a different origin.
app.use((req,res,next)=>{
  res.setHeader("Access-Control-Allow-Origin","https://ospilacell.github.io");
  res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Content-Type,Authorization");
  if(req.method==="OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({limit:"32kb"}));
const PORT = Number(process.env.SERVER_PORT || process.env.PORT || 3000);
const BRIDGE_TOKEN = process.env.BRIDGE_TOKEN;
if (!BRIDGE_TOKEN) throw new Error("Set BRIDGE_TOKEN environment variable");

let live = null;
let liveGeneration = 0;
let liveStatus = "disconnected";
let liveHandle = "";
let liveReconnectTimer = null;
let liveReconnectAttempt = 0;
let liveReconnectInFlight = false;
let liveStreamEnded = false;
const LIVE_RECONNECT_DELAYS_MS = [5000, 10000, 20000, 30000, 45000];
let chatCount = 0;
let lastChatAt = null;
let lastError = "";
const clients = new Set();
let liveEventSequence = 0;
const arenaProcessedEvents = new Set();

// TikTok can deliver a short burst of chat callbacks close together. Buffer
// briefly and sort by TikTok's original createTime before forwarding to games.
const CHAT_REORDER_WINDOW_MS = 150;
let pendingChatBroadcasts = [];
let chatFlushTimer = null;
let chatArrivalSequence = 0;
function flushChatBroadcasts() {
  chatFlushTimer = null;
  const batch = pendingChatBroadcasts;
  pendingChatBroadcasts = [];
  batch.sort((a,b) => {
    if (a.sourceAt != null && b.sourceAt != null && a.sourceAt !== b.sourceAt) {
      return a.sourceAt - b.sourceAt;
    }
    if (a.sourceAt != null && b.sourceAt == null) return -1;
    if (a.sourceAt == null && b.sourceAt != null) return 1;
    return a.sequence - b.sequence;
  });
  for (const item of batch) broadcast(item.payload);
}
function queueChatBroadcast(payload) {
  pendingChatBroadcasts.push({payload,sourceAt:payload.sourceAt,sequence:++chatArrivalSequence});
  if (!chatFlushTimer) chatFlushTimer = setTimeout(flushChatBroadcasts, CHAT_REORDER_WINDOW_MS);
}

function authorized(req) {
  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "") || req.query.token;
  return token === BRIDGE_TOKEN;
}
function broadcast(payload) {
  const eventTypes = ["comment","gift","like","join","follow","share"];
  const outgoing = eventTypes.includes(payload?.type)
    ? {...payload,eventId:payload.eventId || (Date.now()+"-"+(++liveEventSequence))}
    : payload;
  const data = JSON.stringify(outgoing);
  for (const ws of clients) if (ws.readyState === WebSocket.OPEN) ws.send(data);
}

function clearLiveReconnect() {
  if (liveReconnectTimer) clearTimeout(liveReconnectTimer);
  liveReconnectTimer = null;
  liveReconnectAttempt = 0;
  liveReconnectInFlight = false;
}
function scheduleLiveReconnect(conn, generation) {
  if (liveReconnectTimer || liveReconnectInFlight || liveStreamEnded ||
      live !== conn || generation !== liveGeneration) return;
  if (liveReconnectAttempt >= LIVE_RECONNECT_DELAYS_MS.length) {
    liveStatus = "disconnected";
    lastError = lastError || "reconnect_limit_reached";
    broadcast({type:"status",status:liveStatus,username:liveHandle,error:lastError});
    return;
  }
  const delay = LIVE_RECONNECT_DELAYS_MS[liveReconnectAttempt++];
  liveStatus = "reconnecting";
  broadcast({type:"status",status:liveStatus,username:liveHandle,retryInMs:delay,attempt:liveReconnectAttempt});
  liveReconnectTimer = setTimeout(async () => {
    liveReconnectTimer = null;
    if (liveStreamEnded || live !== conn || generation !== liveGeneration) return;
    liveReconnectInFlight = true;
    try {
      const result = await conn.connect();
      if (live !== conn || generation !== liveGeneration || liveStreamEnded) {
        try { await conn.disconnect(); } catch {}
        return;
      }
      liveReconnectAttempt = 0;
      liveStatus = "connected";
      lastError = "";
      broadcast({type:"status",status:liveStatus,username:liveHandle,roomId:result?.roomId,reconnected:true});
    } catch (error) {
      if (live === conn && generation === liveGeneration && !liveStreamEnded) {
        lastError = String(error?.message || error).slice(0,180);
      }
    } finally {
      liveReconnectInFlight = false;
      if (live === conn && generation === liveGeneration && !liveStreamEnded && liveStatus !== "connected") {
        scheduleLiveReconnect(conn, generation);
      }
    }
  }, delay);
}
app.get("/", (_req,res) => res.json({
  ok:true,
  service:"Word Wheel TikTok Bridge",
  status:liveStatus,
  frontend:"https://ospilacell.github.io/word-wheel-web/",
  endpoints:{health:"/health",connect:"POST /connect",disconnect:"POST /disconnect",websocket:"/game"}
}));
app.get("/health", (_req,res) => res.json({ok:true,status:liveStatus,handle:liveHandle,clients:clients.size,chatCount,lastChatAt,eventTypes:["comment","gift","like","join","follow","share"],lastError}));

// In-memory LIVE Arena scores shared by connected game clients.
// Scores survive browser refreshes while this bridge process remains running.
const arenaScores = new Map();
const arenaTestScores = new Map();
let arenaEventStatus = "idle";
let arenaUpdatedAt = null;
app.get("/event/leaderboard", (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  const scores = [...arenaScores.entries()]
    .map(([uniqueId,p])=>({uniqueId,nickname:p.nickname,score:p.score}))
    .sort((a,b)=>b.score-a.score).slice(0,50);
  res.json({ok:true,status:arenaEventStatus,updatedAt:arenaUpdatedAt,scores});
});
app.post("/event/state", (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  const status = String(req.body?.status || "");
  if (!["running","paused","ended"].includes(status)) return res.status(400).json({error:"invalid event status"});
  if (status === "running" && req.body?.reset === true) {
    arenaScores.clear();
    arenaProcessedEvents.clear();
  }
  arenaEventStatus = status;
  arenaUpdatedAt = new Date().toISOString();
  broadcast({type:"eventState",status:arenaEventStatus,at:Date.now()});
  res.json({ok:true,status:arenaEventStatus});
});
app.post("/event/score", (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  if (arenaEventStatus !== "running") return res.status(409).json({error:"event_not_running"});
  const uniqueId = String(req.body?.uniqueId || "").trim().toLowerCase().slice(0,40);
  const nickname = String(req.body?.nickname || uniqueId || "Penonton").trim().slice(0,60);
  const points = Math.floor(Number(req.body?.points));
  const eventId = String(req.body?.eventId || "").trim().slice(0,100);
  if (!uniqueId || !Number.isFinite(points) || points < 1 || points > 100000) return res.status(400).json({error:"invalid score"});
  if (eventId && arenaProcessedEvents.has(eventId)) {
    const current = arenaScores.get(uniqueId);
    return res.json({ok:true,duplicate:true,score:current?.score || 0,updatedAt:arenaUpdatedAt});
  }
  const current = arenaScores.get(uniqueId) || {nickname,score:0};
  current.nickname = nickname;
  current.score += points;
  arenaScores.set(uniqueId,current);
  if (eventId) {
    arenaProcessedEvents.add(eventId);
    if (arenaProcessedEvents.size > 5000) arenaProcessedEvents.delete(arenaProcessedEvents.values().next().value);
  }
  arenaUpdatedAt = new Date().toISOString();
  res.json({ok:true,duplicate:false,score:current.score,updatedAt:arenaUpdatedAt});
});

// Isolated test leaderboard: simulated scores never mix with real LIVE participants.
app.get("/event/test/leaderboard", (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  const scores = [...arenaTestScores.entries()]
    .map(([uniqueId,p])=>({uniqueId,nickname:p.nickname,score:p.score}))
    .sort((a,b)=>b.score-a.score).slice(0,10);
  res.json({ok:true,status:arenaEventStatus,scores});
});
app.post("/event/test/score", (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  if (arenaEventStatus !== "running") return res.status(409).json({error:"event_not_running"});
  const uniqueId = String(req.body?.uniqueId || "").trim().toLowerCase().slice(0,40);
  const nickname = String(req.body?.nickname || "UJI COBA").trim().slice(0,60);
  const points = Math.floor(Number(req.body?.points));
  if (!uniqueId || !Number.isFinite(points) || points < 1 || points > 100000) return res.status(400).json({error:"invalid test score"});
  const current = arenaTestScores.get(uniqueId) || {nickname,score:0};
  current.nickname = nickname;
  current.score += points;
  arenaTestScores.set(uniqueId,current);
  res.json({ok:true,score:current.score});
});
app.post("/event/test/reset", (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  arenaTestScores.clear();
  res.json({ok:true,cleared:true});
});

app.post("/connect", async (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  const uniqueId = String(req.body?.username || "").replace(/^@/,"").trim();
  if (!/^[A-Za-z0-9._]{2,30}$/.test(uniqueId)) return res.status(400).json({error:"username TikTok tidak valid"});
  const generation = ++liveGeneration;
  clearLiveReconnect();
  liveStreamEnded = false;
  const previous = live;
  live = null;
  try {
    if (previous) { try { await previous.disconnect(); } catch {} }
    if (generation !== liveGeneration) return res.status(409).json({error:"connection_superseded"});
    liveHandle = uniqueId;
    liveStatus = "connecting";
    lastError = "";
    broadcast({type:"status",status:liveStatus,username:liveHandle});
    const conn = new TikTokLiveConnection(uniqueId);
    live = conn;
    const isCurrent = () => live === conn && generation === liveGeneration;
    conn.on(WebcastEvent.CHAT, data => {
      if (!isCurrent()) return;
      const comment = String(data.content ?? data.comment ?? data.text ?? "").trim().slice(0,160);
      if (!comment) return;
      chatCount++;
      lastChatAt = new Date().toISOString();
      const nickname = String(data.user?.nickname || data.user?.uniqueId || "Penonton").slice(0,60);
      const uniqueId = String(data.user?.uniqueId || "").slice(0,40);
      // TikTok's source timestamp lets us restore comment order when events arrive
      // close together in a burst instead of trusting callback scheduling alone.
      const rawCreateTime = Number(data.common?.createTime ?? data.createTime);
      const sourceAt = Number.isFinite(rawCreateTime) && rawCreateTime > 0
        ? (rawCreateTime < 1e12 ? rawCreateTime * 1000 : rawCreateTime)
        : null;
      queueChatBroadcast({type:"comment",comment,nickname,uniqueId,at:Date.now(),sourceAt});
    });

    // Forward additional TikTok LIVE events without changing the existing CHAT path.
    const eventUser = data => ({
      nickname: String(data?.user?.nickname || data?.user?.uniqueId || "Penonton").slice(0,60),
      uniqueId: String(data?.user?.uniqueId || "").slice(0,40)
    });
    const eventName = (key, fallback) => WebcastEvent?.[key] || fallback;
    const giftEvent = eventName("GIFT","gift");
    const likeEvent = eventName("LIKE","like");
    const memberEvent = eventName("MEMBER","member");
    const socialEvent = eventName("SOCIAL","social");
    let likeDelta = 0;
    let likeFlushTimer = null;
    const queueLike = data => {
      if (!isCurrent()) return;
      const delta = Math.max(0, Number(data?.likeCount ?? data?.count ?? 1) || 0);
      likeDelta += delta;
      if (likeFlushTimer) return;
      likeFlushTimer = setTimeout(() => {
        const total = likeDelta;
        likeDelta = 0;
        likeFlushTimer = null;
        if (isCurrent() && total > 0) broadcast({type:"like",count:total,totalLikeCount:Number(data?.totalLikeCount)||null,at:Date.now()});
      },1000);
    };
    conn.on(giftEvent, data => {
      if (!isCurrent()) return;
      broadcast({
        type:"gift",
        giftId:Number(data?.giftId ?? data?.gift_id)||null,
        giftName:String(data?.giftDetails?.giftName || data?.giftName || data?.gift?.name || "Gift").slice(0,80),
        diamondCount:Number(data?.diamondCount ?? data?.giftDetails?.diamondCount ?? data?.gift?.diamond_count)||0,
        repeatCount:Number(data?.repeatCount ?? data?.repeat_count)||1,
        repeatEnd:Boolean(data?.repeatEnd ?? data?.repeat_end ?? true),
        ...eventUser(data),at:Date.now()
      });
    });
    conn.on(likeEvent, queueLike);
    conn.on(memberEvent, data => {
      if (!isCurrent()) return;
      broadcast({type:"join",...eventUser(data),at:Date.now()});
    });
    conn.on(socialEvent, data => {
      if (!isCurrent()) return;
      const action=String(data?.displayType || data?.label || data?.action || "").toLowerCase();
      if (action.includes("follow")) broadcast({type:"follow",...eventUser(data),at:Date.now()});
      else if (action.includes("share")) broadcast({type:"share",...eventUser(data),at:Date.now()});
    });
    conn.on("error", err => {
      if (!isCurrent()) return;
      lastError = String(err?.exception?.message || err?.message || err).slice(0,180);
      broadcast({type:"status",status:"error",username:liveHandle,error:lastError});
      // A connector error during an unestablished connection has no guaranteed
      // DISCONNECTED event. Retry only while the client reports it is not connected.
      if (!conn.isConnected && !liveStreamEnded) scheduleLiveReconnect(conn, generation);
    });
    conn.on("streamEnd", () => {
      if (!isCurrent()) return;
      liveStreamEnded = true;
      if (liveReconnectTimer) clearTimeout(liveReconnectTimer);
      liveReconnectTimer = null;
      liveStatus = "disconnected";
      lastError = "stream_ended";
      broadcast({type:"status",status:liveStatus,username:liveHandle,error:lastError});
    });
    conn.on(ControlEvent.DISCONNECTED, () => {
      if (!isCurrent()) return;
      liveStatus = "disconnected";
      broadcast({type:"status",status:liveStatus,username:liveHandle});
      scheduleLiveReconnect(conn, generation);
    });
    const result = await conn.connect();
    if (!isCurrent()) {
      try { await conn.disconnect(); } catch {}
      return res.status(409).json({error:"connection_superseded"});
    }
    liveStatus = "connected";
    broadcast({type:"status",status:liveStatus,username:liveHandle,roomId:result.roomId});
    res.json({ok:true,status:liveStatus,username:liveHandle});
  } catch (e) {
    const message = String(e.message || e).slice(0,180);
    if (generation === liveGeneration && live && !liveStreamEnded) {
      const failedConnection = live;
      lastError = message;
      liveStatus = "error";
      broadcast({type:"status",status:liveStatus,username:liveHandle,error:message});
      // connect() may reject before the connector emits DISCONNECTED.
      scheduleLiveReconnect(failedConnection, generation);
    }
    res.status(502).json({error:message});
  }
});
app.post("/disconnect", async (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  const generation = ++liveGeneration;
  clearLiveReconnect();
  liveStreamEnded = true;
  const previous = live;
  live = null;
  try { if (previous) await previous.disconnect(); } catch {}
  if (generation === liveGeneration) {
    liveStatus = "disconnected";
    broadcast({type:"status",status:liveStatus,username:liveHandle});
  }
  res.json({ok:true,status:generation === liveGeneration ? liveStatus : "superseded"});
});
const server = app.listen(PORT, () => console.log("Word Wheel bridge listening on", PORT));
const wss = new WebSocketServer({noServer:true});
server.on("upgrade",(req,socket,head)=>{
  const url = new URL(req.url,"http://localhost");
  if (url.pathname !== "/game" || url.searchParams.get("token") !== BRIDGE_TOKEN) { socket.destroy(); return; }
  wss.handleUpgrade(req,socket,head,ws=>{
    clients.add(ws);
    ws.isAlive = true;
    console.log("Game WebSocket connected; clients:", clients.size);
    ws.send(JSON.stringify({type:"status",status:liveStatus,username:liveHandle}));
    ws.on("pong",()=>{ ws.isAlive = true; });
    ws.on("message",data=>{
      if(String(data)==="ping" && ws.readyState===WebSocket.OPEN) {
        ws.isAlive = true;
        ws.send(JSON.stringify({type:"pong",at:Date.now()}));
      }
    });
    ws.on("close",()=>{ clients.delete(ws); console.log("Game WebSocket closed; clients:",clients.size); });
    ws.on("error",err=>{ clients.delete(ws); console.error("Game WebSocket error:",err.message); });
  });
});

const wsHealthTimer = setInterval(()=>{
  for (const ws of clients) {
    if (ws.isAlive === false) { clients.delete(ws); ws.terminate(); continue; }
    ws.isAlive = false;
    if (ws.readyState === WebSocket.OPEN) ws.ping();
  }
},30000);
server.on("close",()=>clearInterval(wsHealthTimer));
