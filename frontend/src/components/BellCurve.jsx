import { Area, AreaChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';

// Curva a campana della popolazione (media e deviazione standard dal backend)
// con una linea verticale sul rating del giocatore.
export default function BellCurve({ mean, stdDev, rating }) {
  const from = Math.min(mean - 3.5 * stdDev, rating - stdDev / 2);
  const to = Math.max(mean + 3.5 * stdDev, rating + stdDev / 2);
  const steps = 80;
  const data = Array.from({ length: steps + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / steps;
    const y = Math.exp(-((x - mean) ** 2) / (2 * stdDev ** 2));
    return { x: Math.round(x), y };
  });

  return (
    <div className="bell" aria-label={`Distribuzione dei giocatori, il tuo rating è ${Math.round(rating)}`}>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 24, right: 16, bottom: 0, left: 16 }}>
          <XAxis
            dataKey="x"
            type="number"
            domain={[from, to]}
            tickCount={7}
            tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
            stroke="var(--border)"
          />
          <YAxis hide domain={[0, 1.05]} />
          <Area
            type="monotone"
            dataKey="y"
            stroke="var(--accent)"
            strokeWidth={2}
            fill="var(--accent)"
            fillOpacity={0.15}
            isAnimationActive={false}
          />
          <ReferenceLine
            x={rating}
            stroke="var(--text)"
            strokeWidth={2}
            label={{ value: 'Tu', position: 'top', fill: 'var(--text)', fontSize: 13, fontWeight: 600 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
