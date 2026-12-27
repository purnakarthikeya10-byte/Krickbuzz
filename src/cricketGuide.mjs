export const cricketGuideLanguages = [
  { value: 'en', label: 'English', voice: 'en-IN' },
  { value: 'hi', label: 'हिन्दी', voice: 'hi-IN' },
  { value: 'te', label: 'తెలుగు', voice: 'te-IN' }
];

const messages = {
  en: {
    title: 'Cricket guide',
    language: 'Guide language',
    listen: 'Hear score and last ball',
    explain: 'Explain last ball',
    stop: 'Stop voice',
    recapTitle: 'Quick match recap',
    listenRecap: 'Listen to recap',
    lastBall: 'Last ball:',
    noBall: 'There is no ball information yet.',
    wicket: 'A wicket fell. The batter is out.',
    extra: 'This was an extra ball, so it does not count as one of the six balls in the over.',
    six: 'Six runs. The ball went over the boundary.',
    four: 'Four runs. The ball reached the boundary.',
    dot: 'No runs were scored from this ball.',
    runs: count => `The team scored ${count} runs from this ball.`,
    score: ({ team, runs, wickets, overs }) => `${team} have ${runs} runs and ${wickets} ${wickets === 1 ? 'wicket' : 'wickets'} after ${overs} overs.`,
    recapLead: 'Quick recap.',
    recapMoments: 'Recent key moments:',
    noMoments: 'No wicket or boundary in the latest 30 deliveries.',
    wicketMoment: over => `Over ${over}: a wicket fell.`,
    fourMoment: over => `Over ${over}: four runs.`,
    sixMoment: over => `Over ${over}: six runs.`
  },
  hi: {
    title: 'क्रिकेट गाइड',
    language: 'भाषा चुनें',
    listen: 'स्कोर और आखिरी गेंद सुनें',
    explain: 'आखिरी गेंद समझें',
    stop: 'आवाज़ रोकें',
    recapTitle: 'मैच का छोटा सारांश',
    listenRecap: 'सारांश सुनें',
    lastBall: 'आखिरी गेंद:',
    noBall: 'अभी गेंद की जानकारी उपलब्ध नहीं है।',
    wicket: 'एक विकेट गिरा। बल्लेबाज़ आउट हो गया।',
    extra: 'यह अतिरिक्त गेंद थी। इसे ओवर की छह गेंदों में नहीं गिना जाएगा।',
    six: 'छह रन। गेंद सीमा रेखा के बाहर गई।',
    four: 'चार रन। गेंद सीमा रेखा तक पहुँची।',
    dot: 'इस गेंद पर कोई रन नहीं बना।',
    runs: count => `इस गेंद पर टीम ने ${count} रन बनाए।`,
    score: ({ team, runs, wickets, overs }) => `${team} के ${runs} रन हैं और ${wickets} ${wickets === 1 ? 'विकेट गिरा है' : 'विकेट गिरे हैं'}। ${overs} ओवर पूरे हुए।`,
    recapLead: 'मैच का छोटा सारांश।',
    recapMoments: 'हाल के अहम पल:',
    noMoments: 'पिछली 30 गेंदों में कोई विकेट या बाउंड्री नहीं लगी।',
    wicketMoment: over => `ओवर ${over}: विकेट गिरा।`,
    fourMoment: over => `ओवर ${over}: चार रन।`,
    sixMoment: over => `ओवर ${over}: छह रन।`
  },
  te: {
    title: 'క్రికెట్ గైడ్',
    language: 'భాషను ఎంచుకోండి',
    listen: 'స్కోరు, చివరి బంతిని వినండి',
    explain: 'చివరి బంతిని వివరించండి',
    stop: 'వాయిస్ ఆపండి',
    recapTitle: 'మ్యాచ్ చిన్న సారాంశం',
    listenRecap: 'సారాంశం వినండి',
    lastBall: 'చివరి బంతి:',
    noBall: 'ఇంకా బంతి సమాచారం లేదు.',
    wicket: 'ఒక వికెట్ పడింది. బ్యాటర్ అవుట్ అయ్యాడు.',
    extra: 'ఇది అదనపు బంతి. ఓవర్‌లోని ఆరు బంతుల్లో ఇది లెక్కించబడదు.',
    six: 'ఆరు పరుగులు. బంతి బౌండరీ దాటింది.',
    four: 'నాలుగు పరుగులు. బంతి బౌండరీకి చేరింది.',
    dot: 'ఈ బంతికి పరుగులు రాలేదు.',
    runs: count => `ఈ బంతికి జట్టు ${count} పరుగులు చేసింది.`,
    score: ({ team, runs, wickets, overs }) => `${team} ${runs} పరుగులు చేసింది, ${wickets} ${wickets === 1 ? 'వికెట్ పడింది' : 'వికెట్లు పడ్డాయి'}. ${overs} ఓవర్లు పూర్తయ్యాయి.`,
    recapLead: 'మ్యాచ్ చిన్న సారాంశం.',
    recapMoments: 'ఇటీవలి ముఖ్య సంఘటనలు:',
    noMoments: 'ఇటీవలి 30 బంతుల్లో వికెట్ లేదా బౌండరీ లేదు.',
    wicketMoment: over => `ఓవర్ ${over}: వికెట్ పడింది.`,
    fourMoment: over => `ఓవర్ ${over}: నాలుగు పరుగులు.`,
    sixMoment: over => `ఓవర్ ${over}: ఆరు పరుగులు.`
  }
};

function copyFor(language) {
  return messages[language] || messages.en;
}

export function getGuideLabels(language = 'en') {
  const { title, language: languageLabel, listen, explain, stop, recapTitle, listenRecap } = copyFor(language);
  return { title, language: languageLabel, listen, explain, stop, recapTitle, listenRecap };
}

export function explainLastBall(ball, language = 'en') {
  const copy = copyFor(language);
  if (!ball) return copy.noBall;
  if (Number(ball.is_wicket) === 1 || ball.kind === 'wicket') return copy.wicket;
  if (ball.kind === 'wide' || ball.kind === 'no-ball' || Number(ball.is_legal) === 0) return copy.extra;
  const runs = Number(ball.runs_total) || 0;
  if (runs >= 6) return copy.six;
  if (runs >= 4) return copy.four;
  if (runs === 0) return copy.dot;
  return copy.runs(runs);
}

export function buildGuideText(score, ball, language = 'en') {
  const copy = copyFor(language);
  return `${copy.score(score)} ${copy.lastBall} ${explainLastBall(ball, language)}`;
}

export function buildMatchRecap(score, events = [], language = 'en') {
  const copy = copyFor(language);
  const moments = events.filter(event =>
    Number(event.is_wicket) === 1 || Number(event.runs_total) >= 4
  ).slice(-3).map(event => {
    const over = event.over || '';
    if (Number(event.is_wicket) === 1) return copy.wicketMoment(over);
    if (Number(event.runs_total) >= 6) return copy.sixMoment(over);
    return copy.fourMoment(over);
  });
  const recentMoments = moments.length ? `${copy.recapMoments} ${moments.join(' ')}` : copy.noMoments;
  return `${copy.recapLead} ${copy.score(score)} ${recentMoments}`;
}
