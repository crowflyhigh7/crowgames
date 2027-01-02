import { jsonResponse } from './_shared.js';

const GAME_KEY_RE = /^[a-z0-9_-]{1,40}$/;

function checkDb(env) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Database binding is not configured.' }, 503);
  }
  return null;
}

export async function onRequestGet({ request, env }) {
  const dbError = checkDb(env);
  if (dbError) return dbError;

  const url = new URL(request.url);
  const gameKey = url.searchParams.get('game') || '';
  if (!GAME_KEY_RE.test(gameKey)) {
    return jsonResponse({ ok: false, error: 'Invalid game key.' }, 400);
  }

  try {
    const row = await env.DB.prepare(
      `SELECT last_image_id, updated_at FROM game_image_state WHERE game_key = ?`
    )
      .bind(gameKey)
      .first();

    return jsonResponse({
      ok: true,
      gameKey,
      lastImageId: row?.last_image_id || null,
      updatedAt: row?.updated_at || null,
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to load game image state.' }, 500);
  }
}

async function handleUpsert({ request, env }) {
  const dbError = checkDb(env);
  if (dbError) return dbError;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const gameKey = typeof body?.gameKey === 'string' ? body.gameKey : '';
  if (!GAME_KEY_RE.test(gameKey)) {
    return jsonResponse({ ok: false, error: 'Invalid game key.' }, 400);
  }

  let imageId = body?.imageId ?? null;
  if (imageId !== null) {
    if (typeof imageId !== 'string' || !imageId.trim() || imageId.length > 100) {
      return jsonResponse({ ok: false, error: 'Invalid imageId.' }, 400);
    }
    imageId = imageId.trim();
  }

  const now = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO game_image_state (game_key, last_image_id, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(game_key) DO UPDATE SET
         last_image_id = excluded.last_image_id,
         updated_at = excluded.updated_at`
    )
      .bind(gameKey, imageId, now)
      .run();

    return jsonResponse({
      ok: true,
      gameKey,
      lastImageId: imageId,
      updatedAt: now,
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to save game image state.' }, 500);
  }
}

export async function onRequestPut(context) {
  return handleUpsert(context);
}

export async function onRequestPost(context) {
  return handleUpsert(context);
}
