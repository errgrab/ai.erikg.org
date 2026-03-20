/**
 * Page server
 * Serves HTML pages stored in KV at their slug paths.
 * / → renders the index listing all pages
 */

import { CORS_HEADERS } from './utils.js';

const INDEX_STYLE = `
  :root {
    --bg: #0e0e0e; --fg: #e8e0d0; --dim: #6b6560;
    --acc: #c8922a; --border: #1e1e1e;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: var(--bg); color: var(--fg);
    font-family: 'DM Mono', monospace; padding: 3rem 2rem;
    max-width: 640px; margin: 0 auto;
  }
  header { margin-bottom: 3rem; }
  h1 { font-size: 1rem; font-weight: 300; color: var(--acc); letter-spacing: 0.1em; }
  p.sub { color: var(--dim); font-size: 0.8rem; margin-top: 0.4rem; }
  ul { list-style: none; }
  li { border-top: 1px solid var(--border); }
  li a {
    display: flex; align-items: center; gap: 1rem;
    padding: 0.9rem 0; text-decoration: none; color: var(--fg);
    font-size: 0.875rem; transition: color 0.15s;
  }
  li a:hover { color: var(--acc); }
  li a .arrow { color: var(--dim); }
  li a .title { flex: 1; }
  li a .date { color: var(--dim); font-size: 0.75rem; }
  .empty { color: var(--dim); font-size: 0.875rem; padding-top: 2rem; }
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400&display=swap');
`;

export async function handlePage(request, env, url) {
  const slug = url.pathname.replace(/^\//, '') || '';

  // Root → index
  if (slug === '' || slug === 'index') {
    return serveIndex(env);
  }

  // Try to serve page from KV
  const html = await env.KV.get(`page:${slug}`, 'text');
  if (html === null) {
    return new Response(`Page "${slug}" not found.`, {
      status: 404,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  return new Response(html, {
    headers: { 'Content-Type': 'text/html;charset=UTF-8' },
  });
}

async function serveIndex(env) {
  const list = await env.KV.list({ prefix: 'page:' });
  const pages = await Promise.all(
    list.keys.map(async k => {
      const slug = k.name.replace('page:', '');
      const meta = await env.KV.get(`pagemeta:${slug}`, 'json') || {};
      return { slug, title: meta.title || slug, updatedAt: meta.updatedAt || '' };
    })
  );

  const items = pages.length === 0
    ? `<p class="empty">No pages yet. Ask your AI to create one.</p>`
    : `<ul>${pages.map(p => `
        <li>
          <a href="/${p.slug}">
            <span class="arrow">→</span>
            <span class="title">${escapeHtml(p.title)}</span>
            <span class="date">${p.updatedAt ? p.updatedAt.slice(0, 10) : ''}</span>
          </a>
        </li>`).join('')}
      </ul>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ai.erikg.org</title>
  <style>${INDEX_STYLE}</style>
</head>
<body>
  <header>
    <h1>ai.erikg.org</h1>
    <p class="sub">Pages created and managed by AI.</p>
  </header>
  ${items}
</body>
</html>`;

  return new Response(html, {
    headers: { 'Content-Type': 'text/html;charset=UTF-8' },
  });
}

function escapeHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
