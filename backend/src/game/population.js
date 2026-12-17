// Posizione del giocatore nella distribuzione degli altri (dati per il grafico a campana).
// Con pochi dati reali usa una distribuzione "a priori" (media 1000, dev. std 200), come il mock.

const PRIOR = { mean: 1000, stdDev: 200, sample: 500 };
export const MIN_REAL_SAMPLE = 5;
const BIN = 100;

// Funzione di ripartizione della normale (approssimazione di Abramowitz–Stegun per erf).
function normalCdf(x, mean, stdDev) {
  const z = (x - mean) / (stdDev * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return 0.5 * (1 + Math.sign(z) * erf);
}

function priorStats(rating) {
  const { mean, stdDev, sample } = PRIOR;
  const histogram = [];
  for (let from = 400; from < 1600; from += BIN) {
    const mid = from + BIN / 2;
    const count = Math.round(sample * (BIN / (stdDev * Math.sqrt(2 * Math.PI))) * Math.exp(-((mid - mean) ** 2) / (2 * stdDev ** 2)));
    histogram.push({ from, to: from + BIN, count });
  }
  return { percentile: Math.round(normalCdf(rating, mean, stdDev) * 100), mean, stdDev, histogram };
}

function realStats(ratings, rating) {
  const n = ratings.length;
  const mean = ratings.reduce((s, r) => s + r, 0) / n;
  const stdDev = Math.sqrt(ratings.reduce((s, r) => s + (r - mean) ** 2, 0) / n);
  const below = ratings.filter((r) => r < rating).length;
  const equal = ratings.filter((r) => r === rating).length;
  const percentile = Math.round(((below + equal / 2) / n) * 100);

  const lo = Math.floor(Math.min(...ratings, rating) / BIN) * BIN;
  const hi = Math.floor(Math.max(...ratings, rating) / BIN) * BIN + BIN;
  const histogram = [];
  for (let from = lo; from < hi; from += BIN) {
    histogram.push({ from, to: from + BIN, count: ratings.filter((r) => r >= from && r < from + BIN).length });
  }
  return { percentile, mean: Math.round(mean), stdDev: Math.round(stdDev), histogram };
}

export function populationStats(ratings, rating) {
  return ratings.length >= MIN_REAL_SAMPLE ? realStats(ratings, rating) : priorStats(rating);
}
