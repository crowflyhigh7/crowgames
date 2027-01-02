export const ALLOWED_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function checkBindings(env) {
  if (!env?.DB || !env?.IMAGES_BUCKET) {
    return jsonResponse(
      { ok: false, error: 'Image storage bindings (DB / IMAGES_BUCKET) are not configured.' },
      503
    );
  }
  return null;
}

export function sanitizeName(raw, fallback = '이미지') {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}

export function parseDimension(val) {
  const num = Number(val);
  if (!Number.isInteger(num) || num < 1 || num > 10000) {
    return null;
  }
  return num;
}

export function formatImageRow(row) {
  return {
    id: row.id,
    name: row.name,
    contentType: row.content_type,
    width: Number(row.width),
    height: Number(row.height),
    sizeBytes: Number(row.size_bytes),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    url: `/api/images/${encodeURIComponent(row.id)}/file?v=${encodeURIComponent(row.updated_at)}`,
  };
}

export async function listOrderedImages(db) {
  const result = await db
    .prepare(
      `SELECT id, name, content_type, width, height, size_bytes, sort_order, created_at, updated_at
       FROM shared_images
       ORDER BY sort_order ASC, created_at ASC`
    )
    .all();
  return (result.results || []).map(formatImageRow);
}
