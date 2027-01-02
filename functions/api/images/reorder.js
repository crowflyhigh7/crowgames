import { checkBindings, jsonResponse, listOrderedImages } from './_shared.js';

async function handleReorder({ request, env }) {
  const bindingError = checkBindings(env);
  if (bindingError) return bindingError;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const rawIds = body?.ids;
  if (!Array.isArray(rawIds) || rawIds.some((id) => typeof id !== 'string' || !id.trim())) {
    return jsonResponse({ ok: false, error: 'ids must be an array of non-empty strings.' }, 400);
  }

  const deduped = [];
  const seen = new Set();
  for (const id of rawIds) {
    if (!seen.has(id)) {
      seen.add(id);
      deduped.push(id);
    }
  }

  try {
    const existingResult = await env.DB.prepare(
      `SELECT id FROM shared_images ORDER BY sort_order ASC, created_at ASC`
    ).all();
    const existingIds = (existingResult.results || []).map((row) => row.id);
    const existingSet = new Set(existingIds);

    const ordered = deduped.filter((id) => existingSet.has(id));
    const orderedSet = new Set(ordered);
    for (const id of existingIds) {
      if (!orderedSet.has(id)) {
        ordered.push(id);
      }
    }

    if (ordered.length > 0) {
      const statements = ordered.map((id, idx) =>
        env.DB.prepare(`UPDATE shared_images SET sort_order = ? WHERE id = ?`).bind(idx, id)
      );
      await env.DB.batch(statements);
    }

    const images = await listOrderedImages(env.DB);
    return jsonResponse({ ok: true, images });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to reorder images.' }, 500);
  }
}

export async function onRequestPut(context) {
  return handleReorder(context);
}

export async function onRequestPost(context) {
  return handleReorder(context);
}
