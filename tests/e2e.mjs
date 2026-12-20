import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const require = createRequire('/home/user/ai-eye/package.json');
const { createClient } = require('@supabase/supabase-js');
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');

const URL_ = 'http://127.0.0.1:54321', BASE = 'http://127.0.0.1:3000/aieye';
const ANON = process.env.ANON, SERVICE = process.env.SERVICE;
const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL:', name, String(extra).slice(0, 400)); } };
const worker = () => execFileSync('node', ['/home/user/ai-eye/worker/run.mjs'], { env: { ...process.env, SUPABASE_URL: URL_, SUPABASE_SERVICE_ROLE_KEY: SERVICE, GROQ_API_KEY: 'test', GROQ_BASE_URL: 'http://127.0.0.1:4010' }, encoding: 'utf8' });

async function user(email) { await admin.auth.admin.createUser({ email, password: 'Passw0rd!x', email_confirm: true }).catch(() => {}); }
async function sessionFor(email) {
  const c = createClient(URL_, ANON, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password: 'Passw0rd!x' });
  if (error) throw error;
  return data.session;
}
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function as(email) {
  const ctx = await browser.newContext();
  const s = await sessionFor(email);
  await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, ['sb-127-auth-token', JSON.stringify(s)]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', email, e.message));
  return page;
}
const text = (p) => p.locator('body').innerText();
const settle = async (p, url) => { if (url) await p.goto(BASE + url); await p.waitForLoadState('networkidle'); await p.waitForTimeout(400); };
const at = (p, path) => new URL(p.url()).pathname === '/aieye' + path;

for (const e of ['f@test.com', 'a1@test.com', 'e1@test.com', 'e2@test.com', 'a2@test.com', 'x@test.com']) await user(e);
await admin.from('invites').insert({ email: 'f@test.com', role: 'founder' });

{ const ctx = await browser.newContext(); const p = await ctx.newPage();
  await settle(p, '/founder/'); ok('anon redirected to login', at(p, '/login/'), p.url());
  await settle(p, '/'); ok('home loads', (await text(p)).includes('See every sales call'));
  ok('home has pricing link', await p.locator('header a[href$="/pricing/"]').count() > 0);
  await p.click('header >> text=Log in'); await settle(p);
  ok('login button opens login', at(p, '/login/'), p.url());
  const lt = await text(p);
  ok('login has 3 role choices', ['AI EYE team login', 'Company admin login', 'Executive login'].every((t) => lt.includes(t)), lt);
  await settle(p, '/pricing/'); const pt = await text(p);
  ok('pricing shows plans', pt.includes('Starter') && pt.includes('Team') && pt.includes('Enterprise'), pt);
  await settle(p, '/setup/'); ok('setup guide loads', (await text(p)).includes('LeadSquared'));
  await settle(p, '/book/?plan=Team');
  await p.fill('#company', 'Lead Co'); await p.fill('#name', 'Lead Person'); await p.fill('#phone', '9999999999');
  await p.click('button[type=submit]'); await p.waitForSelector('text=Thank you', { timeout: 10000 }).catch(() => {});
  ok('booking saved', (await text(p)).includes('Thank you'), await text(p));
  const anon = createClient(URL_, ANON, { auth: { persistSession: false } });
  const { data: leaked } = await anon.from('leads').select('*');
  ok('anon cannot read bookings', !leaked || leaked.length === 0, JSON.stringify(leaked)); }

{ const p = await as('x@test.com'); await settle(p, '/app/'); ok('uninvited -> pending', at(p, '/pending/'), p.url());
  await settle(p, '/founder/'); ok('uninvited cannot open founder', at(p, '/pending/'), p.url()); }

const F = await as('f@test.com');
await settle(F, '/app/'); ok('founder -> founder panel', at(F, '/founder/'), F.url());
await F.waitForSelector('text=Lead Co', { timeout: 10000 }).catch(() => {});
ok('founder sees website booking', (await text(F)).includes('Lead Co') && (await text(F)).includes('Team'));
await F.click('text=Mark contacted'); await F.waitForSelector('text=Contacted ✓', { timeout: 10000 }).catch(() => {});
ok('founder marks booking contacted', (await text(F)).includes('Contacted ✓'));
for (const [n, a] of [['Mehta Industries', 'a1@test.com'], ['Zenith Realty', 'a2@test.com']]) {
  await F.fill('#name', n); await F.fill('#admin_name', 'Admin ' + n); await F.fill('#admin_email', a);
  await F.click('text=Create company'); await F.waitForSelector(`text=${n} created`, { timeout: 15000 }).catch(() => {});
  ok('company created ' + n, (await text(F)).includes(`${n} created`));
}
await F.fill('#name', 'Dup Co'); await F.fill('#admin_email', 'a1@test.com'); await F.click('text=Create company');
await F.waitForSelector('text=already invited', { timeout: 10000 }).catch(() => {});
ok('duplicate admin email blocked', (await text(F)).includes('already invited'));

const A1 = await as('a1@test.com');
await settle(A1, '/app/'); ok('admin -> admin panel', at(A1, '/admin/'), A1.url());
await A1.waitForSelector('text=Mehta Industries'); ok('admin sees own company name', true);
await settle(A1, '/admin/team/');
for (const [e, n] of [['e1@test.com', 'Amar Singh'], ['e2@test.com', 'Priya']]) {
  await A1.fill('#email', e); await A1.fill('#full_name', n); await A1.click('text=Send invite');
  await A1.waitForSelector(`text=Invited ${e}`, { timeout: 15000 }).catch(() => {});
  ok('invited ' + e, (await text(A1)).includes(`Invited ${e}`));
}
const E1 = await as('e1@test.com'); await settle(E1, '/app/'); ok('exec -> my calls', at(E1, '/me/'), E1.url());
const E2 = await as('e2@test.com'); await settle(E2, '/app/');

await settle(A1, '/admin/');
await A1.waitForSelector('#executive_id option:has-text("Amar Singh")', { state: 'attached' });
await A1.selectOption('#executive_id', { label: 'Amar Singh' });
await A1.fill('#customer_name', 'Ravi Traders');
await A1.setInputFiles('#file', '/home/user/tools/e2e/call.mp3');
await A1.click('text=Upload and score');
await A1.waitForSelector('text=Uploaded. The AI picks it up', { timeout: 30000 }).catch(() => {});
ok('upload queued', (await text(A1)).includes('Uploaded. The AI picks it up'), await text(A1));
ok('shows in queue', (await text(A1)).includes('In queue'));
const out = worker();
ok('worker scored', /scored in/.test(out), out);
ok('worker log has no call content', !/Ravi|Amar|Hello/.test(out), out);
await A1.waitForSelector('text=Scored', { timeout: 20000 }).catch(() => {});
ok('admin list auto-updates to Scored', (await text(A1)).includes('Scored'));
const { data: calls } = await admin.from('calls').select('id, overall_score, status, duration_seconds');
const callId = calls[0]?.id;
ok('call stored scored', calls[0]?.status === 'done' && calls[0]?.overall_score > 0, JSON.stringify(calls));
ok('duration saved', calls[0]?.duration_seconds === 125);

await settle(E1, '/me/'); ok('e1 sees own call', (await text(E1)).includes('Ravi Traders'));
await settle(E2, '/me/'); ok('e2 does not see it', !(await text(E2)).includes('Ravi Traders'));
await settle(E2, '/call/?id=' + callId); ok('e2 gets not found', (await text(E2)).includes('Call not found'));
await settle(E1, '/call/?id=' + callId);
await E1.waitForSelector('text=Hello, this is Amar', { timeout: 10000 }).catch(() => {});
const t1 = await text(E1);
ok('detail shows transcript', t1.includes('Hello, this is Amar'));
ok('detail shows outcome', t1.includes('Demo booked for Friday 4 pm'));
await E1.waitForSelector('audio', { timeout: 10000 }).catch(() => {});
const src = await E1.locator('audio').getAttribute('src').catch(() => null);
ok('signed audio url works for e1', src && (await fetch(src)).status === 200);
ok('exec has no rescore button', !t1.includes('Score again'));
await settle(E1, '/admin/'); ok('exec bounced from admin', at(E1, '/me/'), E1.url());
await settle(E1, '/founder/'); ok('exec bounced from founder', at(E1, '/me/'), E1.url());

const A2 = await as('a2@test.com'); await settle(A2, '/admin/');
ok('a2 sees own company', (await text(A2)).includes('Zenith Realty'));
ok('a2 does not see co1 call', !(await text(A2)).includes('Ravi Traders'));
await settle(A2, '/call/?id=' + callId); ok('a2 not found on co1 call', (await text(A2)).includes('Call not found'));
const { data: co1 } = await admin.from('companies').select('id').eq('name', 'Mehta Industries').single();
await settle(A2, '/admin/?company=' + co1.id); ok('a2 cannot use ?company to peek', (await text(A2)).includes('Zenith Realty') && !(await text(A2)).includes('Ravi Traders'));

await settle(E1, '/call/?id=' + callId);
await E1.locator('summary', { hasText: 'Dispute this score' }).first().click();
await E1.locator('textarea[name=reason]').first().fill('I introduced myself in the first 5 seconds.');
await E1.locator('text=Send to admin').first().click();
await E1.waitForSelector('text=Dispute sent to your admin.', { timeout: 10000 }).catch(() => {});
ok('dispute sent', (await text(E1)).includes('Dispute sent to your admin.'));
await settle(A1, '/admin/disputes/');
ok('admin sees dispute', (await text(A1)).includes('I introduced myself in the first 5 seconds.'));
await A1.fill('input[name=new_score]', '9');
await A1.fill('input[name=rule]', 'An introduction in the first 10 seconds counts as a full opening.');
await A1.click('button:has-text("Accept")');
await A1.waitForSelector('text=Dispute accepted.', { timeout: 10000 }).catch(() => {});
ok('dispute accepted', (await text(A1)).includes('Dispute accepted.'));
await settle(E1, '/call/?id=' + callId);
ok('exec sees new score', (await text(E1)).includes('9/10') && (await text(E1)).includes('AI gave 4'));
await settle(A1, '/admin/scorecard/');
ok('rule listed', (await text(A1)).includes('An introduction in the first 10 seconds'));
await settle(A1, '/call/?id=' + callId);
await A1.click('text=Score again'); await A1.waitForSelector('text=Queued.', { timeout: 10000 }).catch(() => {});
ok('rescore queued', (await text(A1)).includes('Queued.'));
worker();
const last = await (await fetch('http://127.0.0.1:4010/last')).json();
ok('learned rule injected into AI prompt', last.system.includes('An introduction in the first 10 seconds counts as a full opening.'));
ok('prompt forbids Hindi', last.system.includes('Never use Hindi'));

await settle(F, '/founder/');
const ft = await text(F);
ok('founder sees both companies', ft.includes('Mehta Industries') && ft.includes('Zenith Realty'));
ok('founder sees call', ft.includes('Ravi Traders'));
await settle(F, '/admin/?company=' + co1.id); ok('founder opens company as admin', (await text(F)).includes('Ravi Traders'));

await settle(A1, '/admin/team/');
await A1.locator('tr', { hasText: 'Priya' }).locator('text=Deactivate').click();
await A1.waitForSelector('text=Deactivated.', { timeout: 10000 }).catch(() => {});
await settle(E2, '/app/'); ok('deactivated exec loses access', at(E2, '/pending/'), E2.url());

await browser.close();
console.log(`PASSED ${pass} FAILED ${fail}`);
