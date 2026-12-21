'use client';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell, type AdminCtx } from '@/components/AdminShell';
import { fmtDate } from '@/components/ui';
import { sb } from '@/lib/sb';

type Row = {
  provider: string; settings: Record<string, string>; enabled: boolean; keys_saved: boolean;
  last_synced_at: string | null; last_status: string | null; last_error: string | null; imported_total: number;
};

type Field = { name: string; label: string; secret?: boolean; placeholder?: string; help?: string; def?: string; type?: string; options?: [string, string][] };
type Provider = { id: string; name: string; what: string; steps: string[]; fields: Field[] };

const today = () => new Date().toISOString().slice(0, 10);

const PROVIDERS: Provider[] = [
  {
    id: 'leadsquared',
    name: 'LeadSquared',
    what: 'Imports every recorded phone call from LeadSquared, whichever dialer the company uses with it (Exotel, Ozonetel, Knowlarity, Tata Smartflo, MyOperator and others).',
    steps: [
      'In LeadSquared, create a user named "AI EYE Integration" (so access can be switched off any time).',
      'As that user: My Profile → Settings → API and Webhooks. Copy the API Host, Access Key and Secret Key.',
      'Paste them below and press Save. That is all.',
    ],
    fields: [
      { name: 'host', label: 'API Host', placeholder: 'api-in21.leadsquared.com', help: 'Exactly as shown on the API and Webhooks page.' },
      { name: 'access_key', label: 'Access Key', secret: true },
      { name: 'secret_key', label: 'Secret Key', secret: true },
      { name: 'event_codes', label: 'Phone call activity codes', def: '21,22', help: 'Usually 21 (inbound) and 22 (outbound). Change only if their LeadSquared admin says so.' },
      { name: 'min_seconds', label: 'Skip calls shorter than (seconds)', def: '30', type: 'number' },
      { name: 'start_from', label: 'Import calls from date', def: today(), type: 'date' },
    ],
  },
  {
    id: 'exotel',
    name: 'Exotel',
    what: 'Imports completed calls and their recordings straight from Exotel. Use this only if the company does not use LeadSquared.',
    steps: [
      'In Exotel: Dashboard → Settings → API Settings.',
      'Copy the Account SID, API Key and API Token.',
      'Pick the region the account is in (most Indian accounts are Mumbai), paste and Save.',
    ],
    fields: [
      { name: 'region', label: 'Region', def: 'mumbai', options: [['mumbai', 'Mumbai (India)'], ['singapore', 'Singapore']] },
      { name: 'account_sid', label: 'Account SID' },
      { name: 'api_key', label: 'API Key', secret: true },
      { name: 'api_token', label: 'API Token', secret: true },
      { name: 'min_seconds', label: 'Skip calls shorter than (seconds)', def: '30', type: 'number' },
      { name: 'start_from', label: 'Import calls from date', def: today(), type: 'date' },
    ],
  },
];

function Card({ p, row, ctx, reload }: { p: Provider; row?: Row; ctx: AdminCtx; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const connected = !!row?.keys_saved;

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const settings: Record<string, string> = {};
    const secrets: Record<string, string> = {};
    for (const fl of p.fields) {
      const v = String(f.get(fl.name) ?? '').trim();
      if (fl.secret) secrets[fl.name] = v; else settings[fl.name] = v;
    }
    if (!connected && p.fields.some((fl) => fl.secret && !secrets[fl.name])) return ctx.setMsg(`Paste all the ${p.name} keys first.`);
    if (p.id === 'leadsquared') settings.host = settings.host.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    setBusy(true);
    const { error } = await sb().rpc('save_integration', { p_company: ctx.companyId, p_provider: p.id, p_settings: settings, p_secrets: secrets, p_enabled: true });
    setBusy(false);
    if (error) return ctx.setMsg(error.message);
    form.reset();
    setOpen(false);
    ctx.setMsg(`${p.name} saved. AI EYE checks the connection within 30 minutes; the status below will update.`);
    reload();
  }
  async function toggle() {
    if (!row) return;
    const { error } = await sb().rpc('save_integration', { p_company: ctx.companyId, p_provider: p.id, p_settings: row.settings, p_secrets: {}, p_enabled: !row.enabled });
    ctx.setMsg(error ? error.message : row.enabled ? `${p.name} paused. No new calls will be imported.` : `${p.name} turned back on.`);
    reload();
  }
  async function remove() {
    if (!confirm(`Disconnect ${p.name}? Saved keys are deleted. Calls already imported stay.`)) return;
    const { error } = await sb().rpc('remove_integration', { p_company: ctx.companyId, p_provider: p.id });
    ctx.setMsg(error ? error.message : `${p.name} disconnected and its keys deleted.`);
    reload();
  }

  const state = !row ? ['Not connected', ''] : !row.enabled ? ['Paused', ''] : row.last_error ? ['Needs attention', 'bad'] : row.last_synced_at ? ['Connected', 'ok'] : ['Checking...', 'warn'];
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>{p.name}</h3>
        <span className={`pill ${state[1]}`}>{state[0]}</span>
      </div>
      <p className="mute" style={{ marginTop: 8 }}>{p.what}</p>
      {row && (
        <p className="note">
          {row.last_synced_at ? `Last checked ${fmtDate(row.last_synced_at)} · ` : ''}{row.imported_total} calls imported
          {row.last_status ? ` · ${row.last_status}` : ''}
        </p>
      )}
      {row?.last_error && <p className="err">{row.last_error}</p>}
      <div className="btns">
        <button className="btn p" type="button" onClick={() => setOpen(!open)}>{connected ? 'Change keys or settings' : `Connect ${p.name}`}</button>
        {row && <button className="btn s" type="button" onClick={toggle}>{row.enabled ? 'Pause' : 'Turn on'}</button>}
        {row && <button className="btn s" type="button" onClick={remove}>Disconnect</button>}
      </div>
      {open && (
        <form onSubmit={save} style={{ marginTop: 14 }}>
          <ol style={{ paddingLeft: 20, margin: '0 0 8px' }}>{p.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <div className="row">
            {p.fields.map((fl) => (
              <div key={fl.name}>
                <label htmlFor={`${p.id}-${fl.name}`}>{fl.label}</label>
                {fl.options ? (
                  <select id={`${p.id}-${fl.name}`} name={fl.name} defaultValue={row?.settings?.[fl.name] ?? fl.def}>
                    {fl.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                ) : (
                  <input
                    id={`${p.id}-${fl.name}`} name={fl.name} type={fl.secret ? 'password' : fl.type ?? 'text'} autoComplete="off"
                    placeholder={fl.secret && connected ? 'Saved. Leave blank to keep it' : fl.placeholder}
                    defaultValue={fl.secret ? '' : row?.settings?.[fl.name] ?? fl.def ?? ''}
                    required={!fl.secret && !fl.def && fl.type !== 'number'}
                  />
                )}
                {fl.help && <p className="note" style={{ margin: '4px 0 0' }}>{fl.help}</p>}
              </div>
            ))}
          </div>
          <p className="note" style={{ marginTop: 10 }}>Keys are kept on the server in a locked table. Nobody can read them back here, not even admins.</p>
          <div className="btns"><button className="btn p" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button></div>
        </form>
      )}
    </div>
  );
}

function Integrations({ ctx }: { ctx: AdminCtx }) {
  const [rows, setRows] = useState<Row[]>([]);
  const load = useCallback(async () => {
    const { data } = await sb().from('integrations')
      .select('provider, settings, enabled, keys_saved, last_synced_at, last_status, last_error, imported_total')
      .eq('company_id', ctx.companyId);
    setRows((data ?? []) as Row[]);
  }, [ctx.companyId]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Bring calls in automatically</h3>
        <p className="mute">Connect once. AI EYE checks for new recorded calls every 30 minutes, imports them, and scores them on your scorecard. Calls are matched to executives by their email or name, so add your executives in Team with the same email they use in LeadSquared.</p>
      </div>
      {PROVIDERS.map((p) => <Card key={p.id} p={p} row={rows.find((r) => r.provider === p.id)} ctx={ctx} reload={load} />)}
      <div className="card">
        <h3>Other dialers</h3>
        <p className="mute">Ozonetel, Knowlarity, Tata Smartflo, MyOperator, Servetel and most Indian dialers already send their call recordings into LeadSquared. Connect LeadSquared above and their calls come in too. If a company uses a dialer without LeadSquared, upload calls on the Calls page for now and tell the AI EYE team which dialer it is.</p>
      </div>
    </>
  );
}

export default function Page() {
  return <AdminShell tab="integrations/">{(ctx) => <Integrations ctx={ctx} />}</AdminShell>;
}
