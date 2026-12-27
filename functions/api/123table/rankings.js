const MODES = new Set(['classic', 'reverse', 'alternating', 'shuffle']);
const OUTLINES = new Set(['square', 'circle']);
const STYLES = new Set(['gem-grid', 'crystal', 'pebble', 'orbs', 'mono', 'glass-shard', 'glass-orb']);
const PENALTY_MS = 1000;

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function sanitizeNickname(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
}

function parseBoardParams({ mode, outline, size, hideTrace }) {
  if (!MODES.has(mode) || !OUTLINES.has(outline)) {
    return null;
  }
  const sizeNum = Number(size);
  if (!Number.isInteger(sizeNum) || sizeNum < 3 || sizeNum > 10) {
    return null;
  }
  const hideTraceInt = hideTrace === '1' || hideTrace === 1 || hideTrace === true ? 1 : 0;
  return { mode, outline, size: sizeNum, hideTrace: hideTraceInt };
}

export async function onRequestGet({ request, env }) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Database binding is not configured.' }, 503);
  }

  const url = new URL(request.url);
  const parsed = parseBoardParams({
    mode: url.searchParams.get('mode') || 'classic',
    outline: url.searchParams.get('outline') || 'square',
    size: url.searchParams.get('size') || '5',
    hideTrace: url.searchParams.get('hideTrace') || '0',
  });

  if (!parsed) {
    return jsonResponse({ ok: false, error: 'Invalid query parameters.' }, 400);
  }

  const styleParam = url.searchParams.get('style') || 'all';
  if (styleParam !== 'all' && !STYLES.has(styleParam)) {
    return jsonResponse({ ok: false, error: 'Invalid style filter.' }, 400);
  }

  const rawLimit = Number(url.searchParams.get('limit') || '50');
  const limit = Number.isInteger(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 50;

  let sql = `
    SELECT id, nickname, style, final_ms, raw_ms, mistakes, created_at
    FROM table123_rankings
    WHERE mode = ? AND outline = ? AND size = ? AND hide_trace = ?
  `;
  const bindings = [parsed.mode, parsed.outline, parsed.size, parsed.hideTrace];

  if (styleParam !== 'all') {
    sql += ' AND style = ?';
    bindings.push(styleParam);
  }

  sql += ' ORDER BY final_ms ASC, id ASC LIMIT ?';
  bindings.push(limit);

  try {
    const result = await env.DB.prepare(sql).bind(...bindings).all();
    return jsonResponse({
      ok: true,
      entries: result.results || [],
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to load rankings.' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Database binding is not configured.' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const nickname = sanitizeNickname(body?.nickname);
  if (!nickname) {
    return jsonResponse({ ok: false, error: '닉네임을 입력해 주세요 (1~16자).' }, 400);
  }

  const parsed = parseBoardParams({
    mode: body?.mode,
    outline: body?.outline,
    size: body?.size,
    hideTrace: body?.hideTrace,
  });
  const style = body?.style;

  if (!parsed || !STYLES.has(style)) {
    return jsonResponse({ ok: false, error: 'Invalid board configuration.' }, 400);
  }

  const rawMs = Math.round(Number(body?.rawMs));
  const mistakes = Math.round(Number(body?.mistakes ?? 0));

  if (!Number.isInteger(mistakes) || mistakes < 0 || mistakes > 500) {
    return jsonResponse({ ok: false, error: 'Invalid mistakes count.' }, 400);
  }

  const minPlausibleMs = parsed.size * parsed.size * 80;
  if (!Number.isInteger(rawMs) || rawMs < minPlausibleMs || rawMs > 3600000) {
    return jsonResponse({ ok: false, error: '유효하지 않은 기록 시간입니다.' }, 400);
  }

  const finalMs = rawMs + mistakes * PENALTY_MS;

  try {
    const insertResult = await env.DB.prepare(
      `INSERT INTO table123_rankings
        (nickname, mode, outline, size, hide_trace, style, final_ms, raw_ms, mistakes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        nickname,
        parsed.mode,
        parsed.outline,
        parsed.size,
        parsed.hideTrace,
        style,
        finalMs,
        rawMs,
        mistakes,
      )
      .run();

    const insertedId = Number(insertResult.meta?.last_row_id || 0);

    const rankRow = await env.DB.prepare(
      `SELECT COUNT(*) + 1 AS rank
       FROM table123_rankings
       WHERE mode = ? AND outline = ? AND size = ? AND hide_trace = ?
         AND (final_ms < ? OR (final_ms = ? AND id < ?))`,
    )
      .bind(
        parsed.mode,
        parsed.outline,
        parsed.size,
        parsed.hideTrace,
        finalMs,
        finalMs,
        insertedId,
      )
      .first();

    return jsonResponse(
      {
        ok: true,
        id: insertedId,
        rank: Number(rankRow?.rank || 1),
        finalMs,
      },
      201,
    );
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to save ranking.' }, 500);
  }
}
