function fallbackCommentary(ball) {
  if (ball.is_wicket) return 'A wicket! A dramatic breakthrough changes the contest.';
  if (ball.runs_total === 6) return 'That is enormous - six runs cleared the rope.';
  if (ball.runs_total === 4) return 'Cracking shot! Four runs find the boundary.';
  if (!ball.is_legal) return 'The umpire calls it - an extra is added to the total.';
  if (ball.runs_total === 0) return 'Dot ball. The bowler keeps the batter in check.';
  return `${ball.runs_total} run${ball.runs_total === 1 ? '' : 's'} added to the score.`;
}

async function generateCommentary(ball) {
  const fallback = fallbackCommentary(ball);
  if (!process.env.AI_API_KEY || !process.env.AI_API_URL) return fallback;
  try {
    const prompt = `Write one short cricket commentary line based only on this delivery data: runs=${ball.runs_total}, wicket=${!!ball.is_wicket}, legal=${!!ball.is_legal}, extras=${ball.extras}, kind=${ball.kind}. No names or invented events.`;
    const response = await fetch(process.env.AI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.AI_API_KEY}` },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], temperature: 0.3, max_tokens: 50 })
    });
    if (!response.ok) return fallback;
    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim().slice(0, 180) || fallback;
  } catch {
    return fallback;
  }
}

async function askMatch(question, context) {
  if (!process.env.AI_API_KEY || !process.env.AI_API_URL) {
    const q = question.toLowerCase();
    if (q.includes('run') && (q.includes('rate') || q.includes('rr'))) return `The current run rate is ${context.runRate} runs per over.`;
    if (q.includes('wicket')) return `The batting side has lost ${context.wickets} wicket${context.wickets === 1 ? '' : 's'}.`;
    if (q.includes('score') || q.includes('runs')) return `The current score is ${context.runs}/${context.wickets} after ${context.overs} overs.`;
    if (q.includes('over') && q.includes('last')) return `The last ball added ${context.lastBall?.runs_total ?? 'no recorded'} runs to the score.`;
    return `Based on stored match data: ${context.runs}/${context.wickets} after ${context.overs} overs, with a run rate of ${context.runRate}.`;
  }
  try {
    const response = await fetch(process.env.AI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.AI_API_KEY}` },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'llama-3.3-70b-versatile', messages: [{ role: 'system', content: `Answer only from this JSON match data. If unknown, say unavailable. ${JSON.stringify(context)}` }, { role: 'user', content: question }], temperature: 0.1, max_tokens: 150 })
    });
    if (!response.ok) return `Based on stored match data: ${context.runs}/${context.wickets} after ${context.overs} overs.`;
    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || 'Information unavailable.';
  } catch {
    return `Based on stored match data: ${context.runs}/${context.wickets} after ${context.overs} overs.`;
  }
}

module.exports = { generateCommentary, askMatch };
