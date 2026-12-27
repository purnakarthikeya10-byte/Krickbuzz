function scoreBall(innings, delivery) {
  const runs = Number(delivery.runs_total || 0);
  const isLegal = delivery.is_legal ? 1 : 0;
  return {
    runs: Number(innings.runs || 0) + runs,
    wickets: Number(innings.wickets || 0) + (delivery.is_wicket ? 1 : 0),
    extras: Number(innings.extras || 0) + Number(delivery.extras || 0),
    legalDeliveries: Number(innings.legal_deliveries || 0) + isLegal
  };
}

function overLabel(legalDeliveries) {
  const overs = Math.floor(legalDeliveries / 6);
  const balls = legalDeliveries % 6;
  return `${overs}.${balls}`;
}

function currentRunRate(runs, legalDeliveries) {
  if (!legalDeliveries) return '0.00';
  return ((runs * 6) / legalDeliveries).toFixed(2);
}

module.exports = { scoreBall, overLabel, currentRunRate };
