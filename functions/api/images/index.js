import {
  ALLOWED_TYPES,
  MAX_FILE_BYTES,
  checkBindings,
  formatImageRow,
  jsonResponse,
  listOrderedImages,
  parseDimension,
  sanitizeName,
} from './_shared.js';

export async function onRequestGet({ env }) {
  const bindingError = checkBindings(env);
  if (bindingError) return bindingError;

  try {
    const images = await listOrderedImages(env.DB);
    return jsonResponse({ ok: true, images });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to load shared images.' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  const bindingError = checkBindings(env);
  if (bindingError) return bindingError;

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid multipart form data.' }, 400);
  }

  const file = formData.get('file');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return jsonResponse({ ok: false, error: 'Image file is required.' }, 400);
  }

  const contentType = file.type;
  const ext = ALLOWED_TYPES[contentType];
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

  const rawFileName = typeof file.name === 'string' ? file.name.replace(/\.[^.]+$/, '') : '';
  const name = sanitizeName(formData.get('name'), sanitizeName(rawFileName, '이미지'));

  const id = crypto.randomUUID();
  const r2Key = `images/${id}.${ext}`;
  const now = new Date().toISOString();

  try {
    const buffer = await file.arrayBuffer();
    await env.IMAGES_BUCKET.put(r2Key, buffer, {
      httpMetadata: { contentType },
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to store image in R2.' }, 500);
  }

  try {
    const orderRow = await env.DB.prepare(
      `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM shared_images`
    ).first();
    const sortOrder = Number(orderRow?.next_order ?? 0);

    await env.DB.prepare(
      `INSERT INTO shared_images
        (id, name, r2_key, content_type, width, height, size_bytes, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, name, r2Key, contentType, width, height, file.size, sortOrder, now, now)
      .run();

    const image = formatImageRow({
      id,
      name,
      content_type: contentType,
      width,
      height,
      size_bytes: file.size,
      sort_order: sortOrder,
      created_at: now,
      updated_at: now,
    });

    return jsonResponse({ ok: true, image }, 201);
  } catch {
    try {
      await env.IMAGES_BUCKET.delete(r2Key);
    } catch {
      // Ignore cleanup error.
    }
    return jsonResponse({ ok: false, error: 'Failed to save image metadata.' }, 500);
  }
}
