# Word Wheel TikTok LIVE Bridge — Enzonic

Backend Node.js persisten untuk meneruskan komentar TikTok LIVE ke game Word Wheel melalui WebSocket. Hosting target: **Enzonic Node.js Generic Server**, bukan Render.

## Deploy di Enzonic

1. Buka https://enzonic.com/nodejs lalu buat akun/login.
2. Buat server/runtime **Node.js generic** (Node 22 disarankan).
3. Hubungkan repository GitHub `ospilacell/word-wheel-web` jika panel mendukung Git Sync, atau unggah isi folder `bridge/` melalui file manager/SFTP.
4. Pastikan `package.json` dan `server.js` berada di direktori kerja aplikasi.
5. Jalankan `npm install`.
6. Atur environment variable:
   - `BRIDGE_TOKEN`: token acak panjang, rahasia.
   - `PORT`: gunakan port yang ditetapkan panel Enzonic. Jika panel otomatis menyediakan `PORT`, biarkan nilai itu.
7. Set start command `npm start`.
8. Start/restart server. Periksa `https://ALAMAT-SERVER/health` jika Enzonic menyediakan HTTPS/reverse proxy untuk port tersebut. Jika memakai alamat/port khusus dari panel, gunakan alamat itu.

## API

- `GET /health` status server.
- `POST /connect` JSON `{"username":"Dudi_Official"}`, header `Authorization: Bearer <BRIDGE_TOKEN>`.
- `POST /disconnect` dengan header yang sama.
- WebSocket `/game?token=<BRIDGE_TOKEN>`.

Pesan komentar:
`{"type":"comment","comment":"jawaban","nickname":"Penonton","uniqueId":"akun","at":0}`

## Hubungkan game

Di Word Wheel, tekan tombol LIVE dan isi URL publik HTTPS/WSS server, token, dan username TikTok tanpa @.

## Catatan penting

- Enzonic Node.js Generic Server mendukung proses Node.js yang berjalan lama dan WebSocket. Free tier yang ditampilkan Enzonic menyediakan 512 MB RAM, 50% CPU, 10 GB SSD, dan always-on 24/7; ketersediaan/kuota dapat berubah. Lihat https://enzonic.com/nodejs.
- Jangan deploy bridge sebagai serverless/function biasa: koneksi WebSocket dan koneksi TikTok memerlukan proses persisten.
- Konektor `tiktok-live-connector` adalah library pihak ketiga tidak resmi. TikTok dapat mengubah sistemnya sehingga koneksi mungkin gagal sewaktu-waktu.
- Jangan masukkan password, cookie, atau kode OTP TikTok. Jangan publikasikan `BRIDGE_TOKEN`.
- GitHub Pages tetap menjadi hosting frontend game; Enzonic menjalankan backend bridge.
