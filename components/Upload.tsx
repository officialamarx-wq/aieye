'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

const MAX_MB = 25; // Groq free tier file limit

export function Upload({ companyId, executives }: { companyId: string; executives: { id: string; label: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get('file') as File | null;
    if (!file || !file.size) return setMsg('Choose an audio file.');
    if (file.size > MAX_MB * 1024 * 1024) return setMsg(`File is over ${MAX_MB} MB. Compress it to MP3 first.`);
    setBusy(true);
    const sb = supabaseBrowser();
    try {
      setMsg('Creating call...');
      const { data: call, error } = await sb.from('calls').insert({
        company_id: companyId,
        executive_id: (fd.get('executive_id') as string) || null,
        customer_name: (fd.get('customer_name') as string)?.trim() || null,
        lead_ref: (fd.get('lead_ref') as string)?.trim() || null,
      }).select('id').single();
      if (error || !call) throw new Error(error?.message || 'Could not create call');
      setMsg('Uploading recording...');
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
      const path = `${companyId}/${call.id}/${safe}`;
      const up = await sb.storage.from('recordings').upload(path, file, { contentType: file.type || 'audio/mpeg' });
      if (up.error) throw new Error(up.error.message);
      const { error: e2 } = await sb.from('calls').update({ recording_path: path }).eq('id', call.id);
      if (e2) throw new Error(e2.message);
      setMsg('Uploaded. Transcribing and scoring, this takes about a minute...');
      form.reset();
      router.refresh();
      const res = await fetch(`/api/calls/${call.id}/process`, { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      setMsg(res.ok ? 'Done. The call is scored.' : `Scoring failed: ${body.error || res.statusText}`);
    } catch (err) {
      setMsg(`Upload failed: ${(err as Error).message}`);
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <h3>Upload a call recording</h3>
      <div className="row">
        <div>
          <label htmlFor="executive_id">Executive</label>
          <select id="executive_id" name="executive_id" defaultValue="">
            <option value="">Unassigned</option>
            {executives.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="customer_name">Customer name</label>
          <input id="customer_name" name="customer_name" placeholder="Optional" />
        </div>
        <div>
          <label htmlFor="lead_ref">Lead ID</label>
          <input id="lead_ref" name="lead_ref" placeholder="Optional, e.g. LeadSquared ID" />
        </div>
      </div>
      <label htmlFor="file">Recording (MP3, WAV, M4A, up to {MAX_MB} MB)</label>
      <input id="file" name="file" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm" required />
      <div className="btns">
        <button className="btn p" type="submit" disabled={busy}>{busy ? 'Working...' : 'Upload and score'}</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </form>
  );
}
