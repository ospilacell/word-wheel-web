# Word Wheel LIVE – Groq Host Worker

This Worker is an optional, server-side text-generation adapter for the HOST. It is deliberately separate from the GitHub Pages game.

## Security
- Never put `GROQ_API_KEY` in the browser, GitHub Pages, source files, or chat.
- Store it as a Cloudflare Worker secret: `npx wrangler secret put GROQ_API_KEY`.
- The Worker only accepts the GitHub Pages origin configured in `worker.js`.
- It does not decide game answers. Local game logic remains authoritative.
- If the Worker/Groq is unavailable, the app must continue using its existing local HOST/TTS path.

## Deploy
1. Install Wrangler and authenticate: `npx wrangler login`.
2. From this directory run `npx wrangler secret put GROQ_API_KEY`, paste the key in the terminal prompt (not in chat).
3. Deploy with `npx wrangler deploy`.
4. Test `POST https://<your-worker-subdomain>.workers.dev/host-response` with JSON such as `{"event":"comment","viewer":"D-Fan","comment":"Halo host!"}` and an Origin header of `https://ospilacell.github.io`.
5. Set the deployed Worker URL in the game only after the endpoint has been tested.

## Model
Default model is `qwen/qwen3.8-27b`. Change `GROQ_MODEL` in `wrangler.toml` only to a model ID enabled for your Groq account.
