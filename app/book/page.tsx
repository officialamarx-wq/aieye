'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PublicPage } from '@/lib/PublicPage';
import { sb } from '@/lib/sb';

function BookForm() {
  const params = useSearchParams();
  const plan = params.get('plan') ?? '';
  const yearly = params.get('billing') === 'yearly';
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    if (!v('company') || (!v('phone') && !v('email'))) return setMsg({ ok: false, text: 'Add your company and a phone number or email.' });
    setBusy(true);
    const { error } = await sb().from('leads').insert({
      company: v('company'), name: v('name') || null, phone: v('phone') || null, email: v('email') || null,
      crm: v('crm') || null, preferred_date: v('date') || null, plan: plan ? `${plan}${yearly ? ' (yearly)' : ''}` : null,
      team_size: parseInt(v('team_size')) || null, message: v('message') || null,
    });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: 'Could not send right now. Please try again in a minute.' });
    form.reset();
    setMsg({ ok: true, text: 'Thank you. Our team will call you within one working day.' });
  }
  return (
    <section className="band"><div className="wrap" style={{ maxWidth: 820 }}>
      <h2>{plan ? `Start with ${plan}` : 'Book a free trial or audit'}</h2>
      <p className="mute">{plan
        ? 'Tell us about your team. We set up your account with you on a short call and send a payment link.'
        : 'Send us 2–3 real sales calls. We audit them free and walk you through the report on a 20-minute call. Prefer WhatsApp? Message us at +91 91162 25442.'}</p>
      <form className="card" onSubmit={submit}>
        <div className="row">
          <div><label htmlFor="company">Company</label><input id="company" name="company" autoComplete="organization" required /></div>
          <div><label htmlFor="name">Your name</label><input id="name" name="name" autoComplete="name" /></div>
        </div>
        <div className="row">
          <div><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" autoComplete="tel" /></div>
          <div><label htmlFor="email">Work email</label><input id="email" name="email" type="email" autoComplete="email" /></div>
        </div>
        <div className="row">
          <div><label htmlFor="crm">CRM</label><select id="crm" name="crm"><option>LeadSquared</option><option>Salesforce</option><option>Zoho</option><option>HubSpot</option><option>Other / none</option></select></div>
          <div><label htmlFor="team_size">Sales executives</label><input id="team_size" name="team_size" type="number" min={1} /></div>
          <div><label htmlFor="date">Preferred date</label><input id="date" name="date" type="date" /></div>
        </div>
        <label htmlFor="message">Anything we should know? (optional)</label>
        <textarea id="message" name="message" />
        <div className="btns">
          <button className="btn p" type="submit" disabled={busy}>{busy ? 'Sending...' : plan ? 'Request setup call' : 'Book'}</button>
          {msg && <span role="status" className={msg.ok ? 'ok-t' : 'err'}>{msg.text}</span>}
        </div>
      </form>
    </div></section>
  );
}

export default function Book() {
  return <PublicPage><Suspense fallback={null}><BookForm /></Suspense></PublicPage>;
}
