import {
  ALLOWED_TYPES,
  MAX_FILE_BYTES,
  checkBindings,
  formatImageRow,
  jsonResponse,
  parseDimension,
  sanitizeName,
} from './_shared.js';

export async function onRequestPut({ request, env, params }) {
  const bindingError = checkBindings(env);
  if (bindingError) return bindingError;

  const id = params?.id;
  if (!id || typeof id !== 'string') {
    return jsonResponse({ ok: false, error: 'Invalid image ID.' }, 400);
  }

  let existing;
  try {
    existing = await env.DB.prepare(
      `SELECT id, name, r2_key, content_type, width, height, size_bytes, sort_order, created_at, updated_at
       FROM shared_images WHERE id = ?`
    )
      .bind(id)
      .first();
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to look up image.' }, 500);
  }

  if (!existing) {
    return jsonResponse({ ok: false, error: 'Image not found.' }, 404);
  }

  const contentTypeHeader = request.headers.get('content-type') || '';
  const now = new Date().toISOString();

  let nextName = existing.name;
  let nextR2Key = existing.r2_key;
  let nextContentType = existing.content_type;
  let nextWidth = Number(existing.width);
  let nextHeight = Number(existing.height);
  let nextSizeBytes = Number(existing.size_bytes);
  let oldR2KeyToDelete = null;

  if (contentTypeHeader.includes('multipart/form-data')) {
    let formData;
    try {
      formData = await request.formData();
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid multipart form data.' }, 400);
    }

    const rawName = formData.get('name');
    if (typeof rawName === 'string' && rawName.trim()) {
      nextName = sanitizeName(rawName, existing.name);
    }

    const file = formData.get('file');
    if (file && typeof file !== 'string' && typeof file.arrayBuffer === 'function') {
      const ext = ALLOWED_TYPES[file.type];
      if (!ext) {
        return jsonResponse({ ok: false, error: 'Unsupported image format.' }, 400);
      }
      if (file.size < 1 || file.size > MAX_FILE_BYTES) {
        return jsonResponse(
          { ok: false, error: 'Image file size must be between 1 byte and 10 MB.' },
          400
        );
      }
      const width = parseDimension(formData.get('width'));
      const height = parseDimension(formData.get('height'));
      if (!width || !height) {
        return jsonResponse({ ok: false, error: 'Valid image width and height are required.' }, 400);
      }

      const candidateKey = `images/${id}.${ext}`;
      try {
        const buffer = await file.arrayBuffer();
        await env.IMAGES_BUCKET.put(candidateKey, buffer, {
          httpMetadata: { contentType: file.type },
        });
      } catch {
        return jsonResponse({ ok: false, error: 'Failed to store updated image in R2.' }, 500);
      }

      if (candidateKey !== existing.r2_key) {
        oldR2KeyToDelete = existing.r2_key;
      }
      nextR2Key = candidateKey;
      nextContentType = file.type;
      nextWidth = width;
      nextHeight = height;
      nextSizeBytes = file.size;
    }
  } else {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
    }
    if (typeof body?.name !== 'string' || !body.name.trim()) {
      return jsonResponse({ ok: false, error: 'Name is required.' }, 400);
    }
    nextName = sanitizeName(body.name, existing.name);
  }

  try {
    await env.DB.prepare(
      `UPDATE shared_images
       SET name = ?, r2_key = ?, content_type = ?, width = ?, height = ?, size_bytes = ?, updated_at = ?
       WHERE id = ?`
    )
      .bind(
        nextName,
        nextR2Key,
        nextContentType,
        nextWidth,
        nextHeight,
        nextSizeBytes,
        now,
        id
      )
      .run();

    if (oldR2KeyToDelete) {
      try {
        await env.IMAGES_BUCKET.delete(oldR2KeyToDelete);
      } catch {
        // Ignore orphan cleanup failure.
      }
    }

    const image = formatImageRow({
      id,
      name: nextName,
      content_type: nextContentType,
      width: nextWidth,
      height: nextHeight,
      size_bytes: nextSizeBytes,
      sort_order: existing.sort_order,
      created_at: existing.created_at,
      updated_at: now,
    });

    return jsonResponse({ ok: true, image });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to update image metadata.' }, 500);
  }
}

export async function onRequestDelete({ env, params }) {
  const bindingError = checkBindings(env);
  if (bindingError) return bindingError;

  const id = params?.id;
  if (!id || typeof id !== 'string') {
    return jsonResponse({ ok: false, error: 'Invalid image ID.' }, 400);
  }

  try {
    const existing = await env.DB.prepare(`SELECT id, r2_key FROM shared_images WHERE id = ?`)
      .bind(id)
      .first();

    if (!existing) {
      return jsonResponse({ ok: false, error: 'Image not found.' }, 404);
    }

    await env.DB.prepare(`DELETE FROM shared_images WHERE id = ?`).bind(id).run();

    try {
      await env.IMAGES_BUCKET.delete(existing.r2_key);
    } catch {
      // Ignore R2 delete failure if object already missing.
    }

    return jsonResponse({ ok: true, deletedId: id });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to delete image.' }, 500);
  }
}
