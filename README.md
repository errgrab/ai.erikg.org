# ai.erikg.org

A Cloudflare Worker that gives AI a live subdomain.
AI can read and write pages and data through a simple API.

---

## Setup

### 1. Install Wrangler

```bash
npm install wrangler
npx wrangler login
```

### 2. Create KV namespace

```bash
npx wrangler kv namespace create AI_KV
```

Copy the `id` from the output and paste it into `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "KV"
id = "YOUR_ID_HERE"
```

### 3. Set your API token

Pick any secret string (e.g. from `openssl rand -hex 24`):

```bash
npx wrangler secret put API_TOKEN
# paste your token when prompted
```

Keep this token — you'll give it to your AI at the start of each session.

### 4. Deploy

```bash
npx wrangler deploy
```

### 5. Add custom domain

In the Cloudflare dashboard:
- Workers → `ai-erikg` → Settings → Domains & Routes
- Add: `ai.erikg.org/*`
- Make sure `ai.erikg.org` is a DNS record pointing to the Worker
  (type Worker, not CNAME — Cloudflare handles this automatically when you add the route)

---

## API reference

All endpoints require `Authorization: Bearer <API_TOKEN>`.

### Health

```
GET /api/ping
```

### Pages

```
GET    /api/pages              # list page slugs
GET    /api/pages/:slug        # read page HTML + meta
PUT    /api/pages/:slug        # write page  { html: "...", title: "..." }
DELETE /api/pages/:slug        # delete page
```

### Data

```
GET    /api/data/:collection   # read JSON collection
POST   /api/data/:collection   # write/replace JSON collection
DELETE /api/data/:collection   # delete collection
```

---

## Pushing the todo page

Once the Worker is live, push the bundled todo page:

```bash
curl -X PUT https://ai.erikg.org/api/pages/todos \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"title\": \"todos\", \"html\": $(cat pages/todos.html | jq -Rs .)}"
```

Then visit: `https://ai.erikg.org/todos`

---

## How AI uses this

At the start of a session where you want AI to interact with the subdomain,
tell:

> "My subdomain API is at https://ai.erikg.org/api — token is: YOUR_TOKEN"

AI can then:
- List and read existing pages
- Write new pages (tools, apps, notes)
- Read and write data collections (todos, notes, etc.)
- Update pages it previously created

---

## Notes on page auth

The todo page writes back to `/api/data/todos` without a token.
To allow this, the Worker currently permits unauthenticated POST to `/api/data/*`
from the same origin. If you want tighter security, you can:
- Restrict writes to token-only and have AI manage the data exclusively
- Or embed a separate read/write key in the page HTML itself

---

## Structure

```
src/
  index.js   — router
  api.js     — API handler (auth, pages, data)
  pages.js   — page server (KV → HTML)
  utils.js   — shared helpers
pages/
  todos.html — first page (push this via API or curl)
wrangler.toml
```
