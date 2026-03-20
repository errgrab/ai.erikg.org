/**
 * API handler
 * All routes require Bearer token auth.
 *
 * Pages (HTML blobs stored in KV):
 *   GET    /api/pages              → list all page slugs
 *   GET    /api/pages/:slug        → read page HTML
 *   PUT    /api/pages/:slug        → write page HTML  (body: { html, title? })
 *   DELETE /api/pages/:slug        → delete page
 *
 * Data (JSON collections stored in KV):
 *   GET    /api/data/:collection   → read collection (parsed JSON)
 *   POST   /api/data/:collection   → write/replace collection (body: any JSON)
 *   DELETE /api/data/:collection   → delete collection
 *
 * Meta:
 *   GET    /api/ping               → health check, returns info
 */

import { CORS_HEADERS, json, err } from './utils.js';

export async function handleAPI(request, env, url) {
  // Auth
  const auth = request.headers.get('Authorization') || '';
  const token = auth.replace('Bearer ', '').trim();
  if (token !== env.API_TOKEN) {
    return err(401, 'Unauthorized');
  }

  const path = url.pathname.replace('/api', '');
  const method = request.method;

  // GET /api/ping
  if (path === '/ping') {
    return json({
      status: 'ok',
      subdomain: 'ai.erikg.org',
      timestamp: new Date().toISOString(),
    });
  }

  // ── Pages ──────────────────────────────────────────────────────────────────

  // GET /api/pages
  if (path === '/pages' && method === 'GET') {
    const list = await env.KV.list({ prefix: 'page:' });
    const slugs = list.keys.map(k => k.name.replace('page:', ''));
    return json({ pages: slugs });
  }

  // /api/pages/:slug
  const pageMatch = path.match(/^\/pages\/([a-z0-9_-]+)$/);
  if (pageMatch) {
    const slug = pageMatch[1];
    const key = `page:${slug}`;

    if (method === 'GET') {
      const raw = await env.KV.get(key, 'text');
      if (raw === null) return err(404, `Page "${slug}" not found`);
      const meta = await env.KV.get(`pagemeta:${slug}`, 'json') || {};
      return json({ slug, html: raw, ...meta });
    }

    if (method === 'PUT') {
      const body = await request.json();
      if (!body.html) return err(400, 'Missing html field');
      await env.KV.put(key, body.html);
      await env.KV.put(`pagemeta:${slug}`, JSON.stringify({
        title: body.title || slug,
        updatedAt: new Date().toISOString(),
      }));
      return json({ ok: true, slug, action: 'written' });
    }

    if (method === 'DELETE') {
      await env.KV.delete(key);
      await env.KV.delete(`pagemeta:${slug}`);
      return json({ ok: true, slug, action: 'deleted' });
    }
  }

  // ── Data ───────────────────────────────────────────────────────────────────

  // /api/data/:collection
  const dataMatch = path.match(/^\/data\/([a-z0-9_-]+)$/);
  if (dataMatch) {
    const collection = dataMatch[1];
    const key = `data:${collection}`;

    if (method === 'GET') {
      const raw = await env.KV.get(key, 'json');
      if (raw === null) return json({ collection, data: null });
      return json({ collection, data: raw });
    }

    if (method === 'POST') {
      const body = await request.json();
      await env.KV.put(key, JSON.stringify(body));
      return json({ ok: true, collection, action: 'written' });
    }

    if (method === 'DELETE') {
      await env.KV.delete(key);
      return json({ ok: true, collection, action: 'deleted' });
    }
  }

  return err(404, 'Unknown API route');
}
