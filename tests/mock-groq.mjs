import http from 'node:http';
let last = { system: '', count: 0 };
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks).toString();
  res.setHeader('Content-Type', 'application/json');
  if (req.url === '/last') return res.end(JSON.stringify(last));
  if (req.url.startsWith('/audio/')) {
    return res.end(JSON.stringify({ text: 'x', duration: 125.4, segments: [
      { start: 0, text: 'Hello, this is Amar from Mehta Industries.' },
      { start: 6, text: 'Hi Amar. I wanted to know the price.' },
      { start: 64, text: 'It is 40,000. Can I book a demo for Friday at 4 pm?' },
      { start: 110, text: 'Yes, Friday works.' } ] }));
  }
  if (req.url === '/chat/completions') {
    const j = JSON.parse(body);
    last = { system: j.messages[0].content, count: last.count + 1 };
    const params = JSON.parse(j.messages[1].content.split('Scorecard parameters:\n')[1].split('\n\nTranscript:')[0]);
    const scores = params.map((p, i) => ({ parameter_id: p.id, score: i === 0 ? 4 : p.max_score * 0.8, evidence: '[0:00] Hello, this is Amar', comment: 'Ask more open questions.' }));
    return res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ summary: 'Customer asked about price; demo booked.', outcome: 'Demo booked for Friday 4 pm', scores }) } }] }));
  }
  res.statusCode = 404; res.end('{}');
}).listen(4010, () => console.log('mock on 4010'));
