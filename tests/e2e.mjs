import { createRequire } from 'node:module';
const require = createRequire('/home/user/ai-eye/package.json');
const { createServerClient } = require('@supabase/ssr');
const { createClient } = require('@supabase/supabase-js');
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');

const URL_ = 'http://127.0.0.1:54321', BASE = 'http://127.0.0.1:3000';
const ANON = process.env.ANON, SERVICE = process.env.SERVICE;
const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL:', name, extra); } };

async function user(email) {
  await admin.auth.admin.createUser({ email, password: 'Passw0rd!x', email_confirm: true }).catch(() => {});
}
async function cookiesFor(email) {
  const jar = [];
  const sb = createServerClient(URL_, ANON, { cookies: { getAll: () => jar, setAll: (l) => { for (const c of l) { const i = jar.findIndex((x) => x.name === c.name); if (i >= 0) jar.splice(i, 1); jar.push({ name: c.name, value: c.value }); } } } });
  const { error } = await sb.auth.signInWithPassword({ email, password: 'Passw0rd!x' });
  if (error) throw error;
  return jar.map((c) => ({ name: c.name, value: c.value, url: BASE }));
}
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function as(email) {
  const ctx = await browser.newContext();
  await ctx.addCookies(await cookiesFor(email));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', email, e.message));
  return page;
}
const text = (p) => p.locator('body').innerText();

for (const e of ['f@test.com', 'a1@test.com', 'e1@test.com', 'e2@test.com', 'a2@test.com', 'x@test.com']) await user(e);
await admin.from('invites').insert({ email: 'f@test.com', role: 'founder' });

// Anonymous visitor
{ const ctx = await browser.newContext(); const p = await ctx.newPage();
  await p.goto(BASE + '/founder'); ok('anon redirected to login', p.url().endsWith('/login'));
  await p.goto(BASE + '/'); ok('home loads', (await text(p)).includes('See every sales call')); }

// Uninvited
{ const p = await as('x@test.com'); await p.goto(BASE + '/app'); ok('uninvited -> pending', p.url().endsWith('/pending'));
  await p.goto(BASE + '/founder'); ok('uninvited cannot open founder', p.url().endsWith('/pending')); }

// Founder creates two companies
const F = await as('f@test.com');
await F.goto(BASE + '/app'); ok('founder -> founder panel', F.url().endsWith('/founder'));
for (const [n, a] of [['Mehta Industries', 'a1@test.com'], ['Zenith Realty', 'a2@test.com']]) {
  await F.fill('#name', n); await F.fill('#admin_name', 'Admin ' + n); await F.fill('#admin_email', a);
  await F.click('text=Create company'); await F.waitForSelector(`text=${n} created`, { timeout: 15000 }).catch(() => {});
  ok('company created ' + n, (await text(F)).includes(`${n} created`));
}

// Admin 1 invites executives
const A1 = await as('a1@test.com');
await A1.goto(BASE + '/app'); ok('admin -> admin panel', A1.url().endsWith('/admin'));
ok('admin sees own company name', (await text(A1)).includes('Mehta Industries'));
await A1.goto(BASE + '/admin/team');
for (const [e, n] of [['e1@test.com', 'Amar Singh'], ['e2@test.com', 'Priya']]) {
  await A1.fill('#email', e); await A1.fill('#full_name', n); await A1.click('text=Send invite'); await A1.waitForSelector(`text=Invited ${e}`, { timeout: 15000 }).catch(() => {});
  ok('invited ' + e, (await text(A1)).includes(`Invited ${e}`));
}
const E1 = await as('e1@test.com'); await E1.goto(BASE + '/app'); ok('exec -> my calls', E1.url().endsWith('/me'));
const E2 = await as('e2@test.com'); await E2.goto(BASE + '/app');

// Admin uploads a call for Amar
await A1.goto(BASE + '/admin');
await A1.selectOption('#executive_id', { label: 'Amar Singh' });
await A1.fill('#customer_name', 'Ravi Traders');
await A1.setInputFiles('#file', '/home/user/tools/e2e/call.mp3');
await A1.click('text=Upload and score');
await A1.waitForSelector('text=Done. The call is scored.', { timeout: 60000 }).catch(() => {});
ok('upload scored', (await text(A1)).includes('Done. The call is scored.'), (await text(A1)).slice(0, 600));
await A1.reload();
ok('call in admin list', (await text(A1)).includes('Ravi Traders'));
const { data: calls } = await admin.from('calls').select('id, overall_score, status, duration_seconds');
const callId = calls[0]?.id;
ok('call stored scored', calls[0]?.status === 'done' && calls[0]?.overall_score > 0, JSON.stringify(calls));
ok('duration saved', calls[0]?.duration_seconds === 125);

// Exec views
await E1.goto(BASE + '/me'); ok('e1 sees own call', (await text(E1)).includes('Ravi Traders'));
await E2.goto(BASE + '/me'); ok('e2 does not see it', !(await text(E2)).includes('Ravi Traders'));
const r404 = await E2.goto(BASE + '/calls/' + callId); ok('e2 gets 404 on e1 call', r404.status() === 404);
await E1.goto(BASE + '/calls/' + callId);
const t1 = await text(E1);
ok('detail shows transcript', t1.includes('Hello, this is Amar'));
ok('detail shows outcome', t1.includes('Demo booked for Friday 4 pm'));
ok('audio player present', await E1.locator('audio').count() === 1);
const audioSrc = await E1.locator('audio').getAttribute('src');
ok('signed audio url works for e1', (await fetch(audioSrc)).status === 200);
await E1.goto(BASE + '/admin'); ok('exec bounced from admin', E1.url().endsWith('/me'));
await E1.goto(BASE + '/founder'); ok('exec bounced from founder', E1.url().endsWith('/me'));
const apiRes = await E1.request.post(BASE + `/api/calls/${callId}/process`); ok('exec cannot run scoring', apiRes.status() === 403);

// Other company admin
const A2 = await as('a2@test.com'); await A2.goto(BASE + '/admin');
ok('a2 sees own company', (await text(A2)).includes('Zenith Realty'));
ok('a2 does not see co1 call', !(await text(A2)).includes('Ravi Traders'));
ok('a2 404 on co1 call', (await A2.goto(BASE + '/calls/' + callId)).status() === 404);
const { data: co1 } = await admin.from('companies').select('id').eq('name', 'Mehta Industries').single();
await A2.goto(BASE + '/admin?company=' + co1.id); ok('a2 cannot use ?company to peek', (await text(A2)).includes('Zenith Realty') && !(await text(A2)).includes('Ravi Traders'));
ok('a2 api blocked on co1 call', (await A2.request.post(BASE + `/api/calls/${callId}/process`)).status() === 404);

// Dispute flow
await E1.goto(BASE + '/calls/' + callId);
await E1.locator('summary', { hasText: 'Dispute this score' }).first().click();
await E1.locator('textarea[name=reason]').first().fill('I introduced myself in the first 5 seconds.');
await E1.locator('text=Send to admin').first().click(); await E1.waitForLoadState('networkidle');
ok('dispute sent', (await text(E1)).includes('Dispute sent to your admin.'));
await A1.goto(BASE + '/admin/disputes');
ok('admin sees dispute', (await text(A1)).includes('I introduced myself in the first 5 seconds.'));
await A1.fill('input[name=new_score]', '9');
await A1.fill('input[name=rule]', 'An introduction in the first 10 seconds counts as a full opening.');
await A1.click('button[value=accept]'); await A1.waitForLoadState('networkidle');
ok('dispute accepted', (await text(A1)).includes('Dispute accepted.'));
await E1.goto(BASE + '/calls/' + callId);
ok('exec sees new score', (await text(E1)).includes('9/10') && (await text(E1)).includes('AI gave 4'));
await A1.goto(BASE + '/admin/scorecard');
ok('rule listed', (await text(A1)).includes('An introduction in the first 10 seconds'));
// Rescore uses the rule
await A1.goto(BASE + '/calls/' + callId);
await A1.click('text=Score again'); await A1.waitForSelector('text=Done.', { timeout: 60000 });
const last = await (await fetch('http://127.0.0.1:4010/last')).json();
ok('learned rule injected into AI prompt', last.system.includes('An introduction in the first 10 seconds counts as a full opening.'));
ok('prompt forbids Hindi', last.system.includes('Never use Hindi'));

// Founder sees everything
await F.goto(BASE + '/founder');
const ft = await text(F);
ok('founder sees both companies', ft.includes('Mehta Industries') && ft.includes('Zenith Realty'));
ok('founder sees call', ft.includes('Ravi Traders'));
await F.goto(BASE + '/admin?company=' + co1.id); ok('founder opens company as admin', (await text(F)).includes('Ravi Traders'));

// Deactivate
await A1.goto(BASE + '/admin/team');
await A1.locator('tr', { hasText: 'Priya' }).locator('text=Deactivate').click(); await A1.waitForLoadState('networkidle');
await E2.goto(BASE + '/app'); ok('deactivated exec loses access', E2.url().endsWith('/pending'));

await browser.close();
console.log(`PASSED ${pass} FAILED ${fail}`);
