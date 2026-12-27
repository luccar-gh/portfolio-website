# luccar.me chat service

The v2 chat behind the Talk section (PORTFOLIO.md §9). Rust and Axum, per the stack policy. It answers questions about Carlos with an open-weight model, using only the site's `llms.txt` as context, and streams the answer back. When it fails or is rate-limited, the site answers that question offline, so the chat never goes dark.

## Contract

- `POST /chat` with `{ "messages": [{ "role": "user" | "assistant", "content": "…" }] }`. Answers `text/event-stream`. Each event is `data: <piece>` and a blank line, and the stream ends with `data: [DONE]`. A piece that spans lines gets one `data:` line per line, which SSE readers join with `\n`.
- `GET /health` gives `{ "status": "ok", "context": "fetched" | "embedded", "fallback": true }`.
- Errors are JSON `{ "error": "<code>", "message": "…" }`, with `Retry-After` on 429 and 503.
- [`openapi.json`](openapi.json) is generated from the Rust types (`cargo run -- openapi > openapi.json`). A test fails when it is out of date.

## What it will and won't do

- **Context.** `https://www.luccar.me/llms.txt`, fetched once at startup. If that fails, it uses [`context/llms.txt`](context/llms.txt), compiled into the binary. No RAG, no tools.
- **Prompt.** Answer only from the context, about Carlos in the third person, short, in the visitor's language. If the answer isn't there, say so and give his email. No colons, semicolons or dashes in prose, and em dashes that slip through become commas. See `src/prompt.rs`.
- **Input.** The last 6 messages. A visitor's message is at most 400 characters (longer is a 400). Past answers are cut to 400. Bodies are at most 32 KB.
- **Output.** 300 tokens, and 2,000 characters as a hard stop. A leading `<think>` block is dropped.
- **Time.** 20 s per answer in total. The primary has 10 s to start answering. Then the fallback gets the rest.
- **Fallback.** Any failure before the first piece moves on to the fallback provider. That covers 429 and 5xx, and also timeouts, network errors and other 4xx such as a retired model. Once text has been sent, the answer can't switch providers. If the stream breaks, it ends without `[DONE]`.
- **Rate limits.** Per address, 4 a minute and 40 a day (IPv6 counted per /64). Across everyone, 20 a minute. In memory, so deploy one instance.
- **CORS.** Only `https://www.luccar.me`, `https://luccar.me` and `http://localhost:5173`. A browser on any other origin gets a 403 before anything is spent.
- **Logs.** Provider, outcome, character count and time. Never the message text and never the address.

## Run it locally

Needs Rust (the version is pinned in `rust-toolchain.toml`, and rustup installs it on first use). Rust was installed without touching the shell profile, so in a new terminal run `. "$HOME/.cargo/env"` first, or add that line to `~/.zshrc`.

```bash
cargo run --example mock_provider
```

```bash
LLM_BASE_URL=http://127.0.0.1:8081/v1 LLM_MODEL=mock CONTEXT_URL= cargo run
```

Then, from the site folder:

```bash
VITE_CHAT_ENDPOINT=http://localhost:8080/chat pnpm dev
```

The mock streams a fixed sentence and never echoes what was asked. `MOCK_STATUS=429 cargo run --example mock_provider` makes it fail every time, to watch the site answer offline instead.

To try a real model locally, set `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY` to a provider of your own instead of the mock.

## Configuration

| Variable                                                                         | Default                          | Notes                                                             |
| -------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------- |
| `LLM_BASE_URL`, `LLM_MODEL`                                                      | required                         | Any OpenAI-compatible API. `/chat/completions` is appended.       |
| `LLM_API_KEY`                                                                    | none                             | Sent as a bearer token. Keep it in Secret Manager.                |
| `LLM_EXTRA_BODY`                                                                 | none                             | JSON object merged into each request, e.g. to turn reasoning off. |
| `FALLBACK_BASE_URL`, `FALLBACK_MODEL`, `FALLBACK_API_KEY`, `FALLBACK_EXTRA_BODY` | none                             | The same, for the fallback.                                       |
| `CONTEXT_URL`                                                                    | `https://www.luccar.me/llms.txt` | Set it empty to use the embedded copy only.                       |
| `ALLOWED_ORIGINS`                                                                | the three above                  | Comma-separated.                                                  |
| `RATE_PER_IP_PER_MINUTE`, `RATE_PER_IP_PER_DAY`, `RATE_GLOBAL_PER_MINUTE`        | 4, 40, 20                        |                                                                   |
| `TRUSTED_PROXY_HOPS`                                                             | 0                                | 0 uses the socket address. On Cloud Run use 1.                    |
| `PORT`                                                                           | 8080                             | Cloud Run sets it.                                                |
| `RUST_LOG`                                                                       | `info`                           |                                                                   |

The extra bodies can't set `model`, `messages`, `stream`, `max_tokens`, `tools` and the like, so a config change can't lift a guardrail. The guardrail numbers themselves live in `src/config.rs` (`Limits`), on purpose.

## Checks

```bash
cargo fmt --check
```

```bash
cargo clippy --all-targets -- -D warnings
```

```bash
cargo test
```

The tests run the service against mock providers on local ports. They cover streaming, CRLF, fallback on 429, 5xx, hangs and empty answers, the 20 s budget, the 6-turn window, the 400-character limit, rate limits, `X-Forwarded-For`, CORS, `<think>` blocks, the context fetch and the OpenAPI file.

## Refresh the embedded context

The embedded copy is only the fallback. After changing `src/lib/content/`, from the site folder:

```bash
pnpm build && cp build/llms.txt chat-service/context/llms.txt
```

## Deploy to Google Cloud Run

Carlos does this with his own accounts. Nothing here creates accounts or handles keys.

**1. Provider keys.** Create a key at [console.groq.com/keys](https://console.groq.com/keys) and one at [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys). Check that the models in `cloudrun.env.yaml` are still listed, and check their free limits ([Groq limits](https://console.groq.com/settings/limits), [OpenRouter limits](https://openrouter.ai/docs/api/reference/limits)).

**2. Project.** A Google Cloud project with billing enabled (Cloud Run's free tier still needs a billing account).

```bash
gcloud config set project YOUR_PROJECT_ID
```

```bash
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
```

**3. Secrets.** Paste each key when asked, then press Ctrl-D. That keeps them out of the shell history.

```bash
gcloud secrets create groq-api-key --data-file=-
```

```bash
gcloud secrets create openrouter-api-key --data-file=-
```

**4. A service account that can only read those two secrets.**

```bash
gcloud iam service-accounts create luccar-chat --display-name="luccar.me chat"
```

```bash
for s in groq-api-key openrouter-api-key; do gcloud secrets add-iam-policy-binding $s --member="serviceAccount:luccar-chat@$(gcloud config get-value project).iam.gserviceaccount.com" --role=roles/secretmanager.secretAccessor; done
```

**5. Deploy.** From this folder. Cloud Build builds the `Dockerfile`. The first time, gcloud offers to create an Artifact Registry repository, so answer yes. `europe-west1` supports custom domains. One instance keeps the in-memory rate limits exact and the bill at zero.

```bash
gcloud run deploy luccar-chat --source . --region europe-west1 --allow-unauthenticated --service-account="luccar-chat@$(gcloud config get-value project).iam.gserviceaccount.com" --min-instances=0 --max-instances=1 --concurrency=40 --timeout=60 --cpu-boost --env-vars-file=cloudrun.env.yaml --set-secrets=LLM_API_KEY=groq-api-key:latest,FALLBACK_API_KEY=openrouter-api-key:latest
```

**6. Smoke test.**

```bash
URL=$(gcloud run services describe luccar-chat --region europe-west1 --format='value(status.url)')
```

```bash
curl "$URL/health"
```

```bash
curl -N "$URL/chat" -H 'content-type: application/json' -d '{"messages":[{"role":"user","content":"What does Carlos do?"}]}'
```

`context` reads `embedded` until the live site serves `/llms.txt`. Then redeploy, or wait for the next cold start, and it reads `fetched`. To confirm the per-address limit holds behind Cloud Run, send 5 questions quickly with a made-up `-H 'x-forwarded-for: 1.2.3.4'`. The fifth should get a 429.

**7. `chat.luccar.me` (optional, the `run.app` URL works too).** Verify the domain once, map it, then add the DNS record that the mapping prints (a `CNAME` from `chat` to `ghs.googlehosted.com.`) wherever luccar.me's DNS lives. On Vercel DNS that is `vercel dns add luccar.me chat CNAME ghs.googlehosted.com`. The certificate can take up to an hour.

```bash
gcloud domains verify luccar.me
```

```bash
gcloud beta run domain-mappings create --service luccar-chat --domain chat.luccar.me --region europe-west1
```

**8. Point the site at it.** In Vercel, Project → Settings → Environment Variables, set `VITE_CHAT_ENDPOINT` to `https://chat.luccar.me/chat` (or `$URL/chat`) for Production, then redeploy. It is read at build time, so a redeploy is needed.

**Turning it off.** Remove `VITE_CHAT_ENDPOINT` in Vercel and redeploy, and the chat is offline again. Or close the service to the public, and the site falls back to offline answers by itself.

```bash
gcloud run services remove-iam-policy-binding luccar-chat --region europe-west1 --member=allUsers --role=roles/run.invoker
```
