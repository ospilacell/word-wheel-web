const fs = require("node:fs");
const assert = require("node:assert/strict");

const source = fs.readFileSync("bridge/server.js", "utf8");
assert.match(source, /LIVE_RECONNECT_DELAYS_MS\s*=\s*\[5000,\s*10000,\s*20000,\s*30000,\s*45000\]/, "upstream reconnect must use bounded backoff");
assert.match(source, /if \(liveReconnectTimer \|\| liveReconnectInFlight \|\| liveStreamEnded \|\|[\s\S]*live !== conn \|\| generation !== liveGeneration\) return/, "reconnect must prevent duplicate and stale attempts");
assert.match(source, /import \{ TikTokLiveConnection, WebcastEvent, ControlEvent \} from "tiktok-live-connector"/, "connector control event enum must be imported");
assert.match(source, /conn\.on\(ControlEvent\.DISCONNECTED,[\s\S]*scheduleLiveReconnect\(conn, generation\)/, "unexpected disconnect must use the connector control event and schedule reconnect");
assert.match(source, /if \(!conn\.isConnected && !liveStreamEnded\) scheduleLiveReconnect\(conn, generation\)/, "transient errors before connection must schedule reconnect");
assert.match(source, /connect\(\) may reject before the connector emits DISCONNECTED[\s\S]*scheduleLiveReconnect\(failedConnection, generation\)/, "initial connect rejection must schedule reconnect without out-of-scope variables");
assert.match(source, /conn\.on\("streamEnd",[\s\S]*liveStreamEnded = true[\s\S]*liveReconnectTimer = null/, "stream end must stop reconnect");
assert.match(source, /app\.post\("\/disconnect",[\s\S]*clearLiveReconnect\(\)[\s\S]*liveStreamEnded = true/, "manual disconnect must cancel reconnect");
assert.match(source, /LIVE_RECONNECT_DELAYS_MS\[liveReconnectAttempt\+\+\]/, "retry count must be bounded by the delay list");
console.log("TikTok upstream reconnect guardrails: PASS");
