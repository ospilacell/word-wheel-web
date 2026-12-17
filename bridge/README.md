# Word Wheel TikTok LIVE Bridge

Bridge Node.js terpisah untuk meneruskan komentar LIVE ke game Word Wheel melalui WebSocket.

## Deploy
Deploy folder ini sebagai Node.js service pada host yang mendukung WebSocket (bukan GitHub Pages). Set environment:
- `BRIDGE_TOKEN`: token acak panjang dan rahasia.
- `PORT`: disediakan host (opsional).

Build/install: `npm install`
Start: `npm start`

## API
- `GET /health` status tanpa kredensial.
- `POST /connect` JSON `{"username":"Dudi_Official"}`, header `Authorization: Bearer <BRIDGE_TOKEN>`.
- `POST /disconnect` dengan header yang sama.
- WebSocket: `wss://HOST/game?token=<BRIDGE_TOKEN>`.

Pesan WebSocket komentar:
`{"type":"comment","comment":"jawaban","nickname":"Penonton","uniqueId":"akun","at":0}`

## Catatan
Koneksi memakai `tiktok-live-connector`, library pihak ketiga tidak resmi dan dapat berubah/tidak stabil. Akun LIVE harus sedang siaran dan dapat diakses publik. Jangan masukkan password atau cookie TikTok. Token bridge harus dirahasiakan. GitHub Pages hanya untuk frontend; server ini harus di-host terpisah. Uji terlebih dahulu dengan akun LIVE percobaan.
