const CHAT_API_URL = 'https://jitsudo-chatbot.vercel.app/api/chat';
const MAX_BODY_BYTES = 16 * 1024;
const MAX_MESSAGES = 30;
const UPSTREAM_TIMEOUT_MS = 15000;

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function proxyHeaders(source) {
  const headers = new Headers();
  const contentType = source.headers.get('content-type');
  headers.set('content-type', contentType || 'application/json; charset=utf-8');
  headers.set('cache-control', 'no-store');
  return headers;
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'Content-Type',
      'cache-control': 'no-store',
    },
  });
}

export async function onRequestPost({ request }) {
  const contentLength = Number(request.headers.get('content-length') || '0');
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request payload too large.' }, 413);
  }

  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: 'Unable to read request body.' }, 400);
  }

  if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request payload too large.' }, 413);
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  if (!parsed || !Array.isArray(parsed.messages) || parsed.messages.length === 0 || parsed.messages.length > MAX_MESSAGES) {
    return jsonResponse({ error: 'Invalid messages payload.' }, 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstream = await fetch(CHAT_API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ messages: parsed.messages }),
      signal: controller.signal,
    });

    return new Response(upstream.body, {
      status: upstream.status,
      headers: proxyHeaders(upstream),
    });
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return jsonResponse(
      { error: isTimeout ? 'Chat service timed out.' : 'Chat service unavailable.' },
      isTimeout ? 504 : 502
    );
  } finally {
    clearTimeout(timeout);
  }
}
