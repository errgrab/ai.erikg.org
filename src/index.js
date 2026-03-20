/**
 * ai.erikg.org — Worker
 * API + static page server for AI's subdomain
 */

import { handleAPI } from './api.js';
import { handlePage } from './pages.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    // Route: /api/* → API handler
    if (url.pathname.startsWith('/api/')) {
      return handleAPI(request, env, url);
    }

    // Route: /* → page server
    return handlePage(request, env, url);
  }
};
