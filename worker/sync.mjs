// Imports new recorded calls from connected integrations (LeadSquared, Exotel)
// into the scoring queue. Runs before the scorer in the "Score calls" workflow.
// Logs only counts, never keys, phone numbers or call content: Actions logs may be public.
import { createClient } from '@supabase/supabase-js';

const db = process.env.SUPABASE_URL && createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const MAX_PER_RUN = Number(process.env.MAX_IMPORTS_PER_RUN || 40);
const MAX_BYTES = 25 * 1024 * 1024;
const OVERLAP_MS = 15 * 60_000; // re-read the last 15 minutes: recordings often attach late

const pad = (n) => String(n).padStart(2, '0');
// "YYYY-MM-DD HH:MM:SS" in UTC (offsetMin = 0) or IST (offsetMin = 330)
export function stamp(d, offsetMin = 0) {
  const t = new Date(d.getTime() + offsetMin * 60_000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())}`;
}
const safeErr = (e) => String(e?.message || e).replace(/(accessKey|secretKey|key|token)=[^&\s]+/gi, '$1=***').slice(0, 300);

// Collects every string inside a record (also JSON packed in strings), lower-cased copy for matching.
export function strings(obj, out = []) {
  if (obj == null) return out;
  if (typeof obj === 'string') {
    out.push(obj);
    const t = obj.trim();
    if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
      try { strings(JSON.parse(t), out); } catch { /* not JSON */ }
    }
  } else if (typeof obj === 'number') out.push(String(obj));
  else if (Array.isArray(obj)) obj.forEach((v) => strings(v, out));
  else if (typeof obj === 'object') Object.values(obj).forEach((v) => strings(v, out));
  return out;
}
// Key/Value lists (LeadSquared style) and plain objects into one flat map.
export function flat(obj, out = {}) {
  if (Array.isArray(obj)) {
    for (const it of obj) {
      if (it && typeof it === 'object' && 'Key' in it && 'Value' in it) {
        out[it.Key] = it.Value;
        if (typeof it.Value === 'string' && it.Value.trim().startsWith('{')) { try { flat(JSON.parse(it.Value), out); } catch { /* skip */ } }
      }
      else flat(it, out);
    }
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object') flat(v, out); else out[k] = v;
      if (typeof v === 'string' && v.trim().startsWith('{')) { try { flat(JSON.parse(v), out); } catch { /* skip */ } }
    }
  }
  return out;
}
export function findRecordingUrl(rec) {
  const urls = strings(rec).flatMap((s) => s.match(/https?:\/\/[^\s"'<>]+/g) || []);
  return urls.find((u) => /\.(mp3|wav|m4a|ogg|webm|aac)(\?|$)/i.test(u))
    || urls.find((u) => /record/i.test(u)) || null;
}
export function findDuration(rec) {
  const f = flat(rec);
  for (const [k, v] of Object.entries(f)) {
    if (/duration/i.test(k)) {
      const n = Number(String(v).trim());
      if (Number.isFinite(n) && n > 0) return Math.round(n);
      const m = String(v).match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
      if (m) return m[3] ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]);
    }
  }
  return null;
}

// ---------- LeadSquared ----------
async function lsqFetch(host, path, keys, body) {
  const url = `https://${host}${path}?accessKey=${encodeURIComponent(keys.access_key)}&secretKey=${encodeURIComponent(keys.secret_key)}`;
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (res.status === 401) throw new Error('LeadSquared rejected the keys. Check the Access Key and Secret Key.');
  if (res.status === 404) throw new Error('LeadSquared host not found. Check the API Host (e.g. api-in21.leadsquared.com).');
  if (res.status === 429) throw new Error('LeadSquared rate limit hit; will retry next run.');
  if (!res.ok) throw new Error(`LeadSquared answered ${res.status}.`);
  return res.json();
}
export async function* leadsquared(cfg, keys, from, to) {
  const host = String(cfg.host || '').trim();
  if (!host) throw new Error('API Host is missing.');
  const codes = new Set(String(cfg.event_codes || '21,22').split(/[,\s]+/).filter(Boolean));
  for (let page = 1; page <= 20; page++) {
    const data = await lsqFetch(host, '/v2/ProspectActivity.svc/RetrieveRecentlyModified', keys, {
      Parameter: { FromDate: stamp(from), ToDate: stamp(to), IncludeCustomFields: 1 },
      Paging: { PageIndex: page, PageSize: 100 },
      Sorting: { ColumnName: 'CreatedOn', Direction: 0 },
    });
    const list = data?.ProspectActivities || data?.List || [];
    for (const a of list) {
      const f = flat([a.Data || [], a.Fields || []]);
      const code = String(a.EventCode ?? f.ActivityEvent ?? '');
      if (!codes.has(code)) continue;
      const url = findRecordingUrl(a);
      if (!url) continue;
      yield {
        externalId: String(a.Id || f.ProspectActivityId),
        url, auth: null,
        duration: findDuration(a),
        leadRef: a.RelatedProspectId || null,
        customer: null,
        haystack: strings(a).join(' ').toLowerCase(),
        ownerIds: [f.Owner, f.CreatedBy, a.CreatedBy].filter(Boolean).map(String),
      };
    }
    if (list.length < 100) break;
  }
}

// ---------- Exotel ----------
export async function* exotel(cfg, keys, from, to) {
  const sid = String(cfg.account_sid || '').trim();
  if (!sid) throw new Error('Account SID is missing.');
  const base = cfg.region === 'singapore' ? 'https://api.exotel.com' : 'https://api.in.exotel.com';
  const auth = 'Basic ' + Buffer.from(`${keys.api_key}:${keys.api_token}`).toString('base64');
  const q = new URLSearchParams({
    DateCreated: `gte:${stamp(from, 330)};lte:${stamp(to, 330)}`,
    Status: 'completed', PageSize: '100', SortBy: 'DateCreated:asc',
  });
  let next = `/v1/Accounts/${encodeURIComponent(sid)}/Calls.json?${q}`;
  for (let page = 0; next && page < 20; page++) {
    const res = await fetch(base + next, { headers: { Authorization: auth } });
    if (res.status === 401 || res.status === 403) throw new Error('Exotel rejected the keys. Check the API Key, API Token and Account SID.');
    if (!res.ok) throw new Error(`Exotel answered ${res.status}. Check the region and Account SID.`);
    const data = await res.json();
    const calls = data.Calls || (data.Call ? [].concat(data.Call) : []);
    for (const c of calls) {
      if (!c.RecordingUrl) continue;
      yield {
        externalId: String(c.Sid), url: c.RecordingUrl, auth,
        duration: Number(c.Duration) || null, leadRef: null, customer: null,
        haystack: '', ownerIds: [],
      };
    }
    next = data.Metadata?.NextPageUri || null;
  }
}

const SOURCES = { leadsquared, exotel };

async function download(url, auth) {
  let res = await fetch(url, auth ? { headers: { Authorization: auth } } : {});
  if ((res.status === 401 || res.status === 403) && auth) res = await fetch(url); // some links are pre-signed
  if (!res.ok) throw new Error(`recording ${res.status}`);
  const len = Number(res.headers.get('content-length') || 0);
  if (len > MAX_BYTES) throw new Error('recording over 25 MB');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error('recording over 25 MB');
  if (buf.length < 1000) throw new Error('recording empty');
  const type = (res.headers.get('content-type') || '').split(';')[0];
  const ext = (url.split('?')[0].match(/\.(mp3|wav|m4a|ogg|webm|aac)$/i)?.[1] || (type.includes('wav') ? 'wav' : 'mp3')).toLowerCase();
  return { buf, ext, type: type.startsWith('audio/') ? type : `audio/${ext === 'mp3' ? 'mpeg' : ext}` };
}

export function matchExecutive(item, people) {
  for (const p of people) if (p.lsq_user_id && item.ownerIds.includes(p.lsq_user_id)) return p.id;
  if (!item.haystack) return null;
  for (const p of people) if (p.email && item.haystack.includes(p.email.toLowerCase())) return p.id;
  for (const p of people) if (p.full_name && p.full_name.length > 3 && item.haystack.includes(p.full_name.toLowerCase())) return p.id;
  return null;
}

async function syncOne(it, budget) {
  const cfg = it.settings || {};
  const { data: sec } = await db.from('integration_secrets').select('secrets').eq('integration_id', it.id).maybeSingle();
  const keys = sec?.secrets || {};
  const startFrom = cfg.start_from ? new Date(`${cfg.start_from}T00:00:00+05:30`) : new Date(Date.now() - 86_400_000);
  const cursor = it.sync_cursor ? new Date(new Date(it.sync_cursor).getTime() - OVERLAP_MS) : startFrom;
  const from = cursor > startFrom ? cursor : startFrom;
  const to = new Date();
  const minSec = Number(cfg.min_seconds || 0);
  const { data: people } = await db.from('profiles').select('id, email, full_name, lsq_user_id')
    .eq('company_id', it.company_id).eq('role', 'executive').eq('active', true);

  let imported = 0, skipped = 0, failed = 0, full = false;
  for await (const item of SOURCES[it.provider](cfg, keys, from, to)) {
    if (imported >= budget) { full = true; break; }
    if (minSec && item.duration != null && item.duration < minSec) { skipped++; continue; }
    const { data: call, error } = await db.from('calls').insert({
      company_id: it.company_id, source: it.provider, external_id: item.externalId,
      executive_id: matchExecutive(item, people || []), lead_ref: item.leadRef, customer_name: item.customer,
      duration_seconds: item.duration, status: 'uploaded',
    }).select('id').single();
    if (error) { if (error.code !== '23505') failed++; continue; } // 23505: already imported
    try {
      const a = await download(item.url, item.auth);
      const path = `${it.company_id}/${call.id}/recording.${a.ext}`;
      const up = await db.storage.from('recordings').upload(path, a.buf, { contentType: a.type });
      if (up.error) throw new Error(up.error.message);
      await db.from('calls').update({ recording_path: path }).eq('id', call.id);
      imported++;
    } catch {
      failed++;
      await db.from('calls').delete().eq('id', call.id); // try again next run
    }
  }
  const stuck = to - from > 24 * 3600_000; // never let one bad recording hold the window open for days
  return { imported, skipped, failed: stuck ? 0 : failed, failedShown: failed, to: full ? null : to };
}

async function main() {
  const { data: list, error } = await db.from('integrations').select('*').eq('enabled', true).eq('keys_saved', true);
  if (error) throw new Error('Could not read integrations: ' + error.message);
  let budget = MAX_PER_RUN;
  for (const it of list || []) {
    if (!SOURCES[it.provider]) continue;
    try {
      const r = await syncOne(it, Math.max(budget, 0));
      budget -= r.imported;
      const parts = [`${r.imported} new call${r.imported === 1 ? '' : 's'} imported`];
      if (r.skipped) parts.push(`${r.skipped} too short`);
      if (r.failedShown) parts.push(`${r.failedShown} could not be downloaded (will retry)`);
      await db.from('integrations').update({
        last_synced_at: new Date().toISOString(), last_error: null, last_status: parts.join(', '),
        imported_total: it.imported_total + r.imported,
        ...(r.to && !r.failed ? { sync_cursor: r.to.toISOString() } : {}),
      }).eq('id', it.id);
      console.log(`${it.provider} ${it.id.slice(0, 8)}: +${r.imported}`);
    } catch (e) {
      await db.from('integrations').update({ last_synced_at: new Date().toISOString(), last_error: safeErr(e) }).eq('id', it.id);
      console.log(`${it.provider} ${it.id.slice(0, 8)}: error`);
    }
  }
}

if (process.argv[1]?.endsWith('sync.mjs')) main().catch((e) => { console.error(safeErr(e)); process.exit(1); });
