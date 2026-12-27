import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function Logo({ compact=false }) {
  return <div className={`logo ${compact?'compact':''}`}><span className="logo-mark">K</span><div><strong>KRIKBUZZ</strong><small>LIVE</small></div></div>;
}

function Auth({ onAuth }) {
  const [mode,setMode] = useState('welcome');
  const [form,setForm] = useState({name:'',email:'',password:'',confirm:''});
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (mode === 'signup') {
      if (!form.name.trim()) return setError('Full name is required');
      if (form.password !== form.confirm) return setError('Passwords do not match');
    }
    setLoading(true);
    try {
      const data = await api(`/api/auth/${mode}`, { method:'POST', body:JSON.stringify(form) });
      onAuth(data.user);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  if (mode === 'welcome') return <main className="auth-shell welcome">
    <div className="stadium-lights"><i/><i/><i/><i/></div>
    <nav><Logo/><span className="live-pill"><b/> LIVE NOW</span></nav>
    <section className="welcome-copy">
      <p className="eyebrow">THE MATCH NEVER STOPS</p>
      <h1>Feel every<br/><em>moment live.</em></h1>
      <p className="lead">Ball-by-ball action, intelligent predictions, and the roar of the crowd — all in one match centre.</p>
      <div className="welcome-actions">
        <button className="primary" onClick={()=>setMode('login')}>Sign in <span>→</span></button>
        <button className="secondary" onClick={()=>setMode('signup')}>Create account</button>
      </div>
      <div className="trust"><span>●</span> 12,480 fans watching <b>•</b> No. 1 live cricket experience</div>
    </section>
    <div className="cricket-visual"><div className="ball"/><div className="orbit"/><div className="pitch"/></div>
  </main>;
  return <main className="auth-shell form-shell">
    <nav><button className="back" onClick={()=>setMode('welcome')}>←</button><Logo/></nav>
    <section className="auth-card">
      <p className="eyebrow">{mode === 'signup' ? 'JOIN THE CROWD' : 'WELCOME BACK'}</p>
      <h2>{mode === 'signup' ? 'Create your account' : 'Sign in to Krikbuzz'}</h2>
      <form onSubmit={submit}>
        {mode === 'signup' && <label>Full name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Alex Morgan" autoComplete="name"/></label>}
        <label>Email address<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com" autoComplete="email"/></label>
        <label>Password<div className="password-wrap"><input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="••••••••" autoComplete={mode==='signup'?'new-password':'current-password'}/></div></label>
        {mode === 'signup' && <label>Confirm password<input type="password" value={form.confirm} onChange={e=>setForm({...form,confirm:e.target.value})} placeholder="••••••••"/></label>}
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary submit" disabled={loading}>{loading ? 'Please wait…' : mode==='signup'?'Create account':'Sign in'} <span>→</span></button>
      </form>
      <p className="auth-switch">{mode==='signup'? 'Already have an account?':'New to Krikbuzz?'} <button onClick={()=>{setError('');setMode(mode==='signup'?'login':'signup')}}>{mode==='signup'?'Sign in':'Create account'}</button></p>
    </section>
  </main>;
}

function Stat({ label, value }) { return <div className="stat"><span>{label}</span><strong>{value}</strong></div>; }

function Dashboard({ user, onLogout }) {
  const [tab,setTab] = useState('match');
  const [snapshot,setSnapshot] = useState(null);
  const [balls,setBalls] = useState([]);
  const [leaderboard,setLeaderboard] = useState([]);
  const [chat,setChat] = useState([]);
  const [question,setQuestion] = useState('');
  const [answer,setAnswer] = useState('');
  const [chatText,setChatText] = useState('');
  const [status,setStatus] = useState('connecting');
  const [toast,setToast] = useState('');
  const [prediction,setPrediction] = useState('');
  const seqRef = useRef(0);

  const refresh = async () => {
    const [snapshotData, ballData, board, chatData] = await Promise.all([
      api('/api/matches/demo'),
      api('/api/matches/demo/balls?since=0'),
      api('/api/matches/demo/leaderboard'),
      api('/api/matches/demo/chat')
    ]);
    setSnapshot(snapshotData);
    setBalls(ballData.balls);
    if (ballData.balls.length) seqRef.current = ballData.balls.at(-1).seq;
    setLeaderboard(board.leaderboard);
    setChat(chatData.messages);
  };
  useEffect(() => {
    let alive=true;
    (async()=>{
      await refresh();
    })();
    const socketUrl = `${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws?matchId=demo&since=${seqRef.current}`;
    const ws = new WebSocket(socketUrl);
    ws.onopen=()=>setStatus('live');
    ws.onclose=()=>setStatus('reconnecting');
    ws.onmessage=async event=>{
      const payload=JSON.parse(event.data);
      if(payload.type==='ball'){
        seqRef.current=Math.max(seqRef.current,payload.seq);
        const ballData=await api(`/api/matches/demo/balls?since=${payload.seq-1}`);
        setBalls(prev=>[...prev.filter(b=>b.seq<payload.seq), ...ballData.balls].slice(-20));
        refresh();
      }
      if(payload.type==='chat') setChat(prev=>[...prev,{id:payload.message.id,name:payload.message.name,text:payload.message.text,createdAt:payload.message.createdAt}].slice(-50));
      if(payload.type==='leaderboard_update') refresh();
    };
    const retry=setInterval(()=>{if(ws.readyState===WebSocket.CLOSED){}},1000);
    return()=>{alive=false;clearInterval(retry);ws.close()};
  },[]);

  useEffect(()=>{
    refresh().catch(()=>{});
  },[]);

  const innings = snapshot?.innings || {runs:0,wickets:0,legal_deliveries:0,extras:0};
  const overs = `${Math.floor(innings.legal_deliveries/6)}.${innings.legal_deliveries%6}`;
  const runRate = innings.legal_deliveries ? (innings.runs*6/innings.legal_deliveries).toFixed(2) : '0.00';
  const sendChat=async(e)=>{
    e.preventDefault();
    try { await api('/api/matches/demo/chat',{method:'POST',body:JSON.stringify({text:chatText})}); setChatText(''); }
    catch(e){setToast(e.message)}
  };
  const predict=async bucket=>{
    setPrediction(bucket);
    const over=Math.floor(innings.legal_deliveries/6)+1;
    try { await api('/api/matches/demo/predictions',{method:'POST',body:JSON.stringify({innings:1,over,bucket})}); setToast(`Prediction locked: ${bucket} runs`); }
    catch(e){setToast(e.message)}
  };
  const ask=async(e)=>{
    e.preventDefault();
    try { const data=await api('/api/matches/demo/ask',{method:'POST',body:JSON.stringify({question})}); setAnswer(data.answer); }
    catch(e){setToast(e.message)}
  };
  const logout=async()=>{await api('/api/auth/logout',{method:'POST'}).catch(()=>{});onLogout()};

  return <div className="app-shell">
    <aside>
      <Logo/>
      <nav className="side-nav">
        <button className={tab==='match'?'active':''} onClick={()=>setTab('match')}><span>◉</span>Match centre</button>
        <button className={tab==='predictions'?'active':''} onClick={()=>setTab('predictions')}><span>◆</span>Predictions</button>
        <button className={tab==='chat'?'active':''} onClick={()=>setTab('chat')}><span>◌</span>Fan chat</button>
        {user.role==='admin' && <button className={tab==='admin'?'active':''} onClick={()=>setTab('admin')}><span>⚙</span>Admin</button>}
      </nav>
      <div className="profile"><div className="avatar">{user.name[0]}</div><div><strong>{user.name}</strong><span>{user.role==='admin'?'Administrator':'Cricket fan'}</span></div><button onClick={logout} title="Sign out">↗</button></div>
    </aside>
    <main className="dashboard">
      <header><div><p className="eyebrow">MATCH CENTRE</p><h2>{tab==='match'?'Live match':tab==='predictions'?'Win the prediction':tab==='chat'?'Fan stand':'Admin control'}</h2></div><div className={`connection ${status}`}><b/> {status==='live'?'Live sync':status}</div></header>
      {tab==='match' && <>
        <section className="score-card">
          <div className="match-meta"><span className="live-tag"><b/> LIVE</span><span>T20 · Wankhede Stadium</span></div>
          <div className="teams"><div className="team"><div className="crest mum">MUM</div><div><span>Mumbai</span><strong>Hawks</strong></div></div><div className="score"><strong>{innings.runs}<small>/{innings.wickets}</small></strong><span>{overs} OVERS</span></div><div className="team right"><div><span>Bengaluru</span><strong>Blazers</strong></div><div className="crest ben">BEN</div></div></div>
          <div className="score-stats"><Stat label="RUN RATE" value={runRate}/><Stat label="EXTRAS" value={innings.extras}/><Stat label="TARGET" value="—"/></div>
        </section>
        <div className="dashboard-grid">
          <section className="panel deliveries"><div className="panel-head"><h3>Recent deliveries</h3><span>LAST 12 BALLS</span></div><div className="ball-row">{balls.slice(-12).reverse().map(b=><div key={b.id||b.seq} className={`delivery ${b.is_wicket?'wicket':b.runs_total>=4?'boundary':''}`} title={b.commentary||b.kind}><strong>{b.is_wicket?'W':b.runs_total}</strong><span>{b.seq}</span></div>)}</div><div className="commentary">{balls.at(-1)?.commentary||'Waiting for the next delivery…'}</div></section>
          <section className="panel ask"><div className="panel-head"><h3>Ask the match</h3><span className="ai">AI</span></div><form onSubmit={ask}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What's the run rate?" /><button>Ask</button></form>{answer&&<p className="answer">{answer}</p>}</section>
        </div>
      </>}
      {tab==='predictions' && <div className="dashboard-grid">
        <section className="panel prediction"><div className="panel-head"><h3>Predict the next over</h3><span>OVER {Math.floor(innings.legal_deliveries/6)+1}</span></div><p>How many runs will be scored?</p><div className="buckets">{['0-5','6-10','11+'].map(b=><button key={b} className={prediction===b?'selected':''} onClick={()=>predict(b)}><strong>{b}</strong><span>{b==='11+'?'RUNS':'RUNS'}</span></button>)}</div></section>
        <Leaderboard board={leaderboard}/>
      </div>}
      {tab==='chat' && <section className="panel chat-panel"><div className="chat-stream">{chat.map(m=><div className="chat-message" key={m.id||`${m.name}${m.createdAt}`}><div className="avatar small">{m.name?.[0]||'F'}</div><div><strong>{m.name}</strong><p>{m.text}</p></div></div>)}</div><form onSubmit={sendChat}><input value={chatText} onChange={e=>setChatText(e.target.value)} placeholder="Join the conversation…" maxLength={300}/><button>Send</button></form></section>}
      {tab==='admin' && <AdminPanel user={user}/>}
      {toast&&<button className="toast" onClick={()=>setToast('')}>{toast} ×</button>}
    </main>
  </div>;
}

function Leaderboard({board}) {
  return <section className="panel leaderboard"><div className="panel-head"><h3>Leaderboard</h3><span>LIVE</span></div>{board.length?board.map(row=><div className={`leader ${row.currentUser?'me':''}`} key={row.userId}><b>{row.rank}</b><div className="avatar small">{row.username[0]}</div><div><strong>{row.username}</strong><span>{row.correct} correct · {row.accuracy}% accuracy</span></div><strong>{row.points} pts</strong></div>):<div className="empty-state">Predictions will populate the leaderboard.</div>}</section>;
}

function AdminPanel() {
  const [users,setUsers]=useState([]); const [enabled,setEnabled]=useState(true);
  useEffect(()=>{api('/api/admin/users').then(d=>setUsers(d.users)).catch(()=>{})},[]);
  const control=async action=>{const d=await api(`/api/admin/simulator/${action}`,{method:'POST'});setEnabled(d.simulatorEnabled)};
  const simulate=()=>api('/api/matches/demo/simulate',{method:'POST'});
  return <div className="dashboard-grid"><section className="panel"><div className="panel-head"><h3>Demo simulator</h3><span>{enabled?'RUNNING':'STOPPED'}</span></div><div className="admin-actions"><button className="primary" onClick={()=>control('start')}>Start</button><button className="secondary" onClick={()=>control('stop')}>Stop</button><button className="secondary" onClick={simulate}>Generate ball</button></div></section><section className="panel user-list"><div className="panel-head"><h3>Registered users</h3><span>{users.length} USERS</span></div>{users.map(u=><div className="leader" key={u.id}><div className="avatar small">{u.name[0]}</div><div><strong>{u.name}</strong><span>{u.email}</span></div><b>{u.role}</b></div>)}</section></div>;
}

function App(){
  const [user,setUser]=useState(null);
  const [checking,setChecking]=useState(true);
  useEffect(()=>{api('/api/auth/me').then(d=>setUser(d.user)).catch(()=>setUser(null)).finally(()=>setChecking(false))},[]);
  if(checking) return <main className="auth-shell"><div className="auth-card"><p className="eyebrow">STARTING LIVE EXPERIENCE</p><h2>Loading…</h2></div></main>;
  if(!user) return <Auth onAuth={setUser}/>;
  return <Dashboard user={user} onLogout={()=>setUser(null)}/>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
