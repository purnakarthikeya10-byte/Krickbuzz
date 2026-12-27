require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { WebSocketServer, WebSocket } = require('ws');
const { migrate, run, get, all, transaction } = require('./db');
const { scoreBall, overLabel, currentRunRate } = require('./scoring');
const { generateCommentary, askMatch } = require('./ai');

const app = express();
const JWT_SECRET = process.env.JWT_SECRET || 'development-only-secret';
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '100kb' }));

function cookieValue(req, name) {
  const cookie = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(name + '='));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null;
}
function auth(req, res, next) {
  const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const token = bearer || cookieValue(req, 'krikbuzz_token');
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid or expired session' }); }
}
function admin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
}
function setCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `krikbuzz_token=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure}`);
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || name.trim().length < 2) return res.status(400).json({ error: 'Enter your full name' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) return res.status(400).json({ error: 'Enter a valid email address' });
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password || '')) return res.status(400).json({ error: 'Password must have 8 characters, uppercase, lowercase and a number' });
  try {
    const exists = await get('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (exists) return res.status(409).json({ error: 'An account with this email already exists' });
    const password_hash = await bcrypt.hash(password, 12);
    const result = await run('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)', [name.trim(), email.toLowerCase(), password_hash, 'fan']);
    const user = { id: result.lastID, name: name.trim(), email: email.toLowerCase(), role: 'fan' };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
    setCookie(res, token);
    res.status(201).json({ token, user });
  } catch (error) { res.status(500).json({ error: 'Could not create account' }); }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const row = await get('SELECT * FROM users WHERE email = ?', [String(email || '').toLowerCase()]);
  if (!row || !(await bcrypt.compare(String(password || ''), row.password_hash))) return res.status(401).json({ error: 'Invalid email or password' });
  const user = { id: row.id, name: row.name, email: row.email, role: row.role };
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  setCookie(res, token);
  res.json({ token, user });
});

app.post('/api/auth/logout', auth, (_req, res) => {
  res.setHeader('Set-Cookie', 'krikbuzz_token=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  res.json({ ok: true });
});

app.get('/api/auth/me', auth, (req, res) => res.json({ user: req.user }));

app.get('/api/matches', auth, async (_req, res) => {
  res.json(await all('SELECT * FROM matches ORDER BY CASE status WHEN \'live\' THEN 0 ELSE 1 END'));
});

async function matchSnapshot(id) {
  const match = await get('SELECT * FROM matches WHERE id = ?', [id]);
  if (!match) return null;
  const innings = await get('SELECT * FROM innings WHERE match_id=? AND innings=?', [id, match.innings || 1]);
  const balls = await all('SELECT * FROM balls WHERE match_id=? ORDER BY seq DESC LIMIT 12', [id]);
  return { match, innings: innings || { runs: 0, wickets: 0, extras: 0, legal_deliveries: 0 }, recentBalls: balls.reverse() };
}

app.get('/api/matches/:id', auth, async (req, res) => {
  const snapshot = await matchSnapshot(req.params.id);
  if (!snapshot) return res.status(404).json({ error: 'Match not found' });
  res.json(snapshot);
});

app.get('/api/matches/:id/balls', auth, async (req, res) => {
  const since = Math.max(0, Number(req.query.since || 0));
  const balls = await all('SELECT * FROM balls WHERE match_id=? AND seq>? ORDER BY seq ASC', [req.params.id, since]);
  res.json({ balls });
});

app.post('/api/matches/:id/simulate', auth, admin, async (req, res) => {
  try {
    const ball = await createBall(req.params.id);
    res.status(201).json(ball);
  } catch (error) { res.status(404).json({ error: error.message }); }
});

app.post('/api/matches/:id/predictions', auth, async (req, res) => {
  const { innings, over, bucket } = req.body || {};
  if (!['0-5','6-10','11+'].includes(bucket)) return res.status(400).json({ error: 'Choose a valid run bucket' });
  const snapshot = await matchSnapshot(req.params.id);
  if (!snapshot) return res.status(404).json({ error: 'Match not found' });
  const currentOver = Math.floor(snapshot.innings.legal_deliveries / 6);
  if (Number(over) <= currentOver) return res.status(423).json({ error: 'Predictions lock when the over begins' });
  try {
    await run('INSERT INTO predictions (match_id,user_id,innings,over_number,bucket) VALUES (?,?,?,?,?)',
      [req.params.id, req.user.id, Number(innings), Number(over), bucket]);
    res.status(201).json({ ok: true, innings: Number(innings), over: Number(over), bucket });
  } catch { res.status(409).json({ error: 'You have already predicted this over' }); }
});

app.get('/api/matches/:id/leaderboard', auth, async (req, res) => {
  const rows = await all(`
    SELECT u.id,u.name,COALESCE(SUM(p.points),0) AS points,
      SUM(CASE WHEN p.scored=1 AND p.points=10 THEN 1 ELSE 0 END) AS correct,
      COUNT(CASE WHEN p.scored=1 THEN 1 END) AS scored_predictions
    FROM users u LEFT JOIN predictions p ON p.user_id=u.id AND p.match_id=? AND p.scored=1
    GROUP BY u.id,u.name HAVING points>0 OR u.id=?
    ORDER BY points DESC,u.name ASC`, [req.params.id, req.user.id]);
  const leaderboard = rows.map((row, index) => ({
    rank: index + 1, userId: row.id, username: row.name, points: Number(row.points),
    correct: Number(row.correct), accuracy: row.scored_predictions ? Math.round(row.correct / row.scored_predictions * 100) : 0,
    currentUser: row.id === req.user.id
  }));
  res.json({ leaderboard });
});

const chatWindows = new Map();
app.post('/api/matches/:id/chat', auth, async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text || text.length > 300) return res.status(400).json({ error: 'Message must be between 1 and 300 characters' });
  const abusive = /\b(abuse|idiot|stupid|kill|hate)\b/i.test(text);
  if (abusive) return res.status(422).json({ error: 'Message rejected by AI moderation' });
  const now = Date.now();
  const key = `${req.user.id}:${req.params.id}`;
  const timestamps = (chatWindows.get(key) || []).filter(t => now - t < 10000);
  if (timestamps.length >= 5) return res.status(429).json({ error: 'Slow down: 5 messages per 10 seconds allowed' });
  timestamps.push(now); chatWindows.set(key, timestamps);
  const result = await run('INSERT INTO chat_messages (match_id,user_id,text) VALUES (?,?,?)', [req.params.id, req.user.id, text]);
  const message = { id: result.lastID, matchId: req.params.id, userId: req.user.id, name: req.user.name, text, createdAt: new Date().toISOString() };
  broadcast(req.params.id, { type: 'chat', message });
  res.status(201).json({ message });
});

app.get('/api/matches/:id/chat', auth, async (req, res) => {
  const messages = await all(`SELECT c.*,u.name FROM chat_messages c JOIN users u ON u.id=c.user_id
    WHERE c.match_id=? ORDER BY c.id DESC LIMIT 50`, [req.params.id]);
  res.json({ messages: messages.reverse().map(m => ({ id:m.id, name:m.name, text:m.text, createdAt:m.created_at })) });
});

app.post('/api/matches/:id/ask', auth, async (req, res) => {
  const question = String(req.body?.question || '').trim();
  if (!question) return res.status(400).json({ error: 'Ask a match question' });
  const snapshot = await matchSnapshot(req.params.id);
  if (!snapshot) return res.status(404).json({ error: 'Match not found' });
  const innings = snapshot.innings;
  const overs = overLabel(innings.legal_deliveries);
  const context = { runs: innings.runs, wickets: innings.wickets, overs, runRate: currentRunRate(innings.runs, innings.legal_deliveries), extras: innings.extras, lastBall: snapshot.recentBalls.at(-1) || null };
  const answer = await askMatch(question, context);
  res.json({ answer });
});

app.get('/api/admin/users', auth, admin, async (_req, res) => res.json({ users: await all('SELECT id,name,email,role,created_at FROM users ORDER BY id DESC') }));
app.post('/api/admin/simulator/:enabled', auth, admin, async (req, res) => {
  const enabled = req.params.enabled === 'start' ? 1 : 0;
  await run('UPDATE matches SET simulator_enabled=? WHERE id=?', [enabled, 'demo']);
  res.json({ simulatorEnabled: !!enabled });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Map();

function broadcast(matchId, payload) {
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN && client.matchId === matchId) client.send(JSON.stringify(payload));
  }
}

wss.on('connection', async (socket, req) => {
  const url = new URL(req.url, 'http://localhost');
  const matchId = url.searchParams.get('matchId') || 'demo';
  const since = Math.max(0, Number(url.searchParams.get('since') || 0));
  socket.matchId = matchId;
  try {
    const missed = await all('SELECT seq FROM balls WHERE match_id=? AND seq>? ORDER BY seq ASC', [matchId, since]);
    socket.send(JSON.stringify({ type: 'connected', matchId, replayCount: missed.length }));
    for (const ball of missed) socket.send(JSON.stringify({ type: 'ball', seq: ball.seq }));
  } catch { socket.send(JSON.stringify({ type: 'error', message: 'Replay unavailable' })); }
});

async function createBall(matchId) {
  return transaction(async () => {
    const match = await get('SELECT * FROM matches WHERE id=?', [matchId]);
    if (!match) throw new Error('Match not found');
    const innings = await get('SELECT * FROM innings WHERE match_id=? AND innings=?', [matchId, match.innings || 1]);
    const max = await get('SELECT COALESCE(MAX(seq),0) AS seq FROM balls WHERE match_id=?', [matchId]);
    const seq = Number(max.seq) + 1;
    const roll = Math.random();
    let kind = 'dot', runsTotal = 0, batsmanRuns = 0, extras = 0, isLegal = 1, isWicket = 0;
    if (roll < 0.10) { kind='wicket'; isWicket=1; }
    else if (roll < 0.16) { kind='wide'; extras=1; isLegal=0; runsTotal=1; }
    else if (roll < 0.21) { kind='no-ball'; extras=1; isLegal=0; runsTotal=1; }
    else if (roll < 0.34) { kind='single'; runsTotal=1; batsmanRuns=1; }
    else if (roll < 0.46) { kind='double'; runsTotal=2; batsmanRuns=2; }
    else if (roll < 0.55) { kind='four'; runsTotal=4; batsmanRuns=4; }
    else if (roll < 0.62) { kind='six'; runsTotal=6; batsmanRuns=6; }
    else { kind='dot'; }
    const delivery = { runs_total:runsTotal, batsman_runs:batsmanRuns, extras, is_legal:isLegal, is_wicket:isWicket, kind };
    const totals = scoreBall({ ...innings, legal_deliveries:innings.legal_deliveries }, delivery);
    const result = await run(`INSERT INTO balls (match_id,seq,innings,kind,runs_total,batsman_runs,extras,is_legal,is_wicket)
      VALUES (?,?,?,?,?,?,?,?,?)`, [matchId,seq,match.innings||1,kind,runsTotal,batsmanRuns,extras,isLegal,isWicket]);
    await run(`UPDATE innings SET runs=?,wickets=?,extras=?,legal_deliveries=? WHERE match_id=? AND innings=?`,
      [totals.runs,totals.wickets,totals.extras,totals.legalDeliveries,matchId,match.innings||1]);
    await scorePredictions(matchId, match.innings || 1, seq, totals.runs);
    const ball = await get('SELECT * FROM balls WHERE id=?', [result.lastID]);
    generateCommentary(ball).then(commentary => run('UPDATE balls SET commentary=? WHERE id=?', [commentary, ball.id]));
    broadcast(matchId, { type:'ball', seq });
    return ball;
  });
}

async function scorePredictions(matchId, innings, seq, _runs) {
  const match = await get('SELECT * FROM matches WHERE id=?', [matchId]);
  if (!match) return;
  const inningsRow = await get('SELECT * FROM innings WHERE match_id=? AND innings=?', [matchId, innings]);
  if (!inningsRow) return;
  const legal = inningsRow.legal_deliveries;
  const overNumber = Math.floor(legal / 6);
  const completedOver = overNumber;
  if (completedOver > 0 && legal % 6 === 0) {
    const overBallCount = await all('SELECT runs_total,extras,is_legal FROM balls WHERE match_id=? AND innings=? AND seq>? ORDER BY seq ASC',
      [matchId, innings, seq - 6]);
    const sum = overBallCount.filter(b => b.is_legal).reduce((s,b) => s + b.runs_total, 0);
    const actual = sum <= 5 ? '0-5' : sum <= 10 ? '6-10' : '11+';
    const rows = await all('SELECT * FROM predictions WHERE match_id=? AND innings=? AND over_number=? AND scored=0', [matchId, innings, completedOver]);
    for (const prediction of rows) {
      let points = 0;
      if (prediction.bucket === actual) points = 10;
      else {
        const rank = { '0-5':0,'6-10':1,'11+':2 };
        if (Math.abs(rank[prediction.bucket]-rank[actual]) === 1) points = 3;
      }
      await run('UPDATE predictions SET actual_bucket=?,points=?,scored=1 WHERE id=?', [actual,points,prediction.id]);
    }
  }
  broadcast(matchId, { type:'leaderboard_update' });
}

let simulatorTimer = null;
let simulatorRunning = false;
async function startSimulator() {
  if (simulatorRunning) return;
  simulatorRunning = true;
  simulatorTimer = setInterval(async () => {
    const match = await get("SELECT simulator_enabled,status FROM matches WHERE id='demo'");
    if (!match?.simulator_enabled || match.status !== 'live') return;
    try { await createBall('demo'); } catch (error) { console.error('Simulator error', error); }
  }, 3000);
}

const dist = path.resolve(__dirname, '../dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|ws).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

async function start() {
  await migrate();
  if (process.env.DEMO_SIMULATOR !== 'false') await startSimulator();
  const port = Number(process.env.PORT || 3001);
  server.listen(port, () => console.log(`Krikbuzz Live API listening on http://localhost:${port}`));
}

async function shutdown() {
  if (simulatorTimer) clearInterval(simulatorTimer);
  wss.close();
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

if (require.main === module) start().catch(error => { console.error(error); process.exit(1); });
module.exports = { app, server, start, createBall, startSimulator };
