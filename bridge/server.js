import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { TikTokLiveConnection, WebcastEvent } from "tiktok-live-connector";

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
let liveStatus = "disconnected";
let liveHandle = "";
let chatCount = 0;
let lastChatAt = null;
let lastError = "";
const clients = new Set();

function authorized(req) {
  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "") || req.query.token;
  return token === BRIDGE_TOKEN;
}
function broadcast(payload) {
  const data = JSON.stringify(payload);
  for (const ws of clients) if (ws.readyState === WebSocket.OPEN) ws.send(data);
}
app.get("/health", (_req,res) => res.json({ok:true,status:liveStatus,handle:liveHandle,clients:clients.size,chatCount,lastChatAt,lastError}));
let reconnectTimer = null;
let reconnectAttempt = 0;
let manualStop = false;
let connecting = false;

function scheduleTikTokReconnect(reason) {
  if (manualStop || !liveHandle || reconnectTimer) return;
  reconnectAttempt++;
  const delay = Math.min(30000, 3000 * Math.pow(2, Math.min(reconnectAttempt - 1, 4)));
  liveStatus = "reconnecting";
  lastError = String(reason || "TikTok disconnected").slice(0,180);
  broadcast({type:"status",status:liveStatus,username:liveHandle,error:lastError,retryIn:delay});
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    await startTikTokConnection(liveHandle);
  }, delay);
}

async function startTikTokConnection(uniqueId) {
  if (connecting) return;
  connecting = true;
  try {
    if (live) { const old = live; live = null; try { await old.disconnect(); } catch {} }
    liveHandle = uniqueId;
    liveStatus = reconnectAttempt ? "reconnecting" : "connecting";
    broadcast({type:"status",status:liveStatus,username:liveHandle});
    const conn = new TikTokLiveConnection(uniqueId);
    live = conn;
    conn.on(WebcastEvent.CHAT, data => {
      const comment = String(data.content ?? data.comment ?? data.text ?? "").trim().slice(0,160);
      if (!comment) return;
      chatCount++;
      lastChatAt = new Date().toISOString();
      const nickname = String(data.user?.nickname || data.user?.uniqueId || "Penonton").slice(0,60);
      const commenterId = String(data.user?.uniqueId || "").slice(0,40);
      broadcast({type:"comment",comment,nickname,uniqueId:commenterId,at:Date.now()});
    });
    conn.on("error", err => {
      lastError = String(err?.message || err).slice(0,180);
      broadcast({type:"status",status:"error",username:liveHandle,error:lastError});
      scheduleTikTokReconnect(lastError);
    });
    conn.on(WebcastEvent.DISCONNECTED, reason => {
      if (live === conn) live = null;
      scheduleTikTokReconnect(reason || "TikTok disconnected");
    });
    const result = await conn.connect();
    if (live !== conn) return;
    reconnectAttempt = 0;
    liveStatus = "connected";
    lastError = "";
    broadcast({type:"status",status:liveStatus,username:liveHandle,roomId:result.roomId});
  } catch (e) {
    lastError = String(e?.message || e).slice(0,180);
    liveStatus = "error";
    broadcast({type:"status",status:liveStatus,username:liveHandle,error:lastError});
    scheduleTikTokReconnect(lastError);
  } finally {
    connecting = false;
  }
}

app.post("/connect", async (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  const uniqueId = String(req.body?.username || "").replace(/^@/,"").trim();
  if (!/^[A-Za-z0-9._]{2,30}$/.test(uniqueId)) return res.status(400).json({error:"username TikTok tidak valid"});
  if (liveHandle.toLowerCase() === uniqueId.toLowerCase() && (liveStatus === "connected" || liveStatus === "connecting" || liveStatus === "reconnecting")) {
    return res.json({ok:true,status:liveStatus,username:liveHandle,alreadyConnecting:true});
  }
  manualStop = false;
  reconnectAttempt = 0;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  await startTikTokConnection(uniqueId);
  res.json({ok:true,status:liveStatus,username:liveHandle,error:lastError || undefined});
});
app.post("/disconnect", async (req,res) => {
  if (!authorized(req)) return res.status(401).json({error:"unauthorized"});
  manualStop = true;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  const old = live; live = null;
  try { if (old) await old.disconnect(); } catch {}
  liveStatus = "disconnected";
  broadcast({type:"status",status:liveStatus,username:liveHandle});
  res.json({ok:true,status:liveStatus});
});
const server = app.listen(PORT, () => console.log("Word Wheel bridge listening on", PORT));
const wss = new WebSocketServer({noServer:true});
server.on("upgrade",(req,socket,head)=>{
  const url = new URL(req.url,"http://localhost");
  if (url.pathname !== "/game" || url.searchParams.get("token") !== BRIDGE_TOKEN) { socket.destroy(); return; }
  wss.handleUpgrade(req,socket,head,ws=>{
    clients.add(ws);
    ws.send(JSON.stringify({type:"status",status:liveStatus,username:liveHandle}));
    ws.isAlive = true;
    ws.on("pong",()=>{ ws.isAlive = true; });
    ws.on("message",data=>{ if(String(data)==="ping" && ws.readyState===WebSocket.OPEN) ws.send(JSON.stringify({type:"pong",at:Date.now()})); });
    ws.on("close",()=>clients.delete(ws));
    ws.on("error",()=>clients.delete(ws));
  });
});


// WebSocket heartbeat: remove dead clients and keep mobile connections observable.
const wsHeartbeat = setInterval(()=>{
  for (const ws of clients) {
    if (ws.isAlive === false) {
      clients.delete(ws);
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    if (ws.readyState === WebSocket.OPEN) ws.ping();
  }
},25000);
server.on("close",()=>clearInterval(wsHeartbeat));
