import { checkBindings, jsonResponse } from '../_shared.js';

export async function onRequestGet({ env, params }) {
  const bindingError = checkBindings(env);
  if (bindingError) return bindingError;

  const id = params?.id;
  if (!id || typeof id !== 'string') {
    return jsonResponse({ ok: false, error: 'Invalid image ID.' }, 400);
  }

  try {
    const row = await env.DB.prepare(
      `SELECT r2_key, content_type FROM shared_images WHERE id = ?`
    )
      .bind(id)
      .first();

    if (!row) {
      return new Response('Not found', { status: 404 });
    }

    const obj = await env.IMAGES_BUCKET.get(row.r2_key);
    if (!obj) {
      return new Response('Not found', { status: 404 });
    }

    return new Response(obj.body, {
      status: 200,
      headers: {
        'Content-Type': row.content_type || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  } catch {
    return new Response('Internal server error', { status: 500 });
  }
}
