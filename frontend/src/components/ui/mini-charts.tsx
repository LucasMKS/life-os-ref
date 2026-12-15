import { useState } from "react";

interface Point {
  label: string;
  value: number;
  detail: string;
}

export function ActivityBars({ data, title }: { data: Point[]; title: string }) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(1, ...data.map(entry => entry.value));
  const active = selected != null ? data[selected] : undefined;
  return <figure className="os-bars" aria-label={title}>
    <figcaption aria-live="polite">{active?.detail ?? title}</figcaption>
    <div className="os-bars-plot" onPointerLeave={e => { if (e.pointerType === "mouse") setSelected(null); }}>
      {data.map(({ value, label, detail }, index) => (
        <button type="button" key={index} aria-label={detail} aria-pressed={selected === index}
          onFocus={() => setSelected(index)} onBlur={() => setSelected(null)}
          onPointerEnter={() => setSelected(index)} onClick={() => setSelected(index)}>
          <span className="os-bar-rail"><span style={{ height: value > 0 ? (value / max * 100) + "%" : "0%" }} /></span>
          <span>{label}</span>
        </button>
      ))}
    </div>
  </figure>;
}

interface Slice { name: string; color: string; value: number }

export function Breakdown({ data, totalLabel, format = String }: {
  data: Slice[]; totalLabel: string; format?: (value: number) => string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const sum = data.reduce((total, item) => total + item.value, 0);
  const active = selected != null ? data[selected] : undefined;
  const colors = ["#9579fa", "#38bdf8", "#25b894", "#fb9670", "#f472b6"];
  let offset = 0;
  const slices = [];
  for (const [i, item] of data.entries()) {
    const color = /^#[a-f0-9]{6}$/i.test(item.color) ? item.color : colors[i % colors.length];
    const percent = sum > 0 ? item.value / sum * 100 : 0;
    slices.push({ ...item, color, percent, offset });
    offset += percent;
  }
  return <figure className="os-breakdown" aria-label={totalLabel}>
    <div className="os-ring">
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="44" stroke="var(--os-line)" />
        {slices.map((item, i) => (
          <circle key={i} cx="50" cy="50" r="44" pathLength="100"
            stroke={item.color} strokeDasharray={item.percent + " 100"} strokeDashoffset={-item.offset}
            opacity={!active || selected === i ? 1 : .3} />
        ))}
      </svg>
      <figcaption><strong>{format(active?.value ?? sum)}</strong>{active?.name ?? totalLabel}</figcaption>
    </div>
    <div className="os-breakdown-list" onMouseLeave={() => setSelected(null)}>
      {slices.map((item, i) => (
        <button type="button" key={i} onMouseEnter={() => setSelected(i)} onFocus={() => setSelected(i)}
          onBlur={() => setSelected(null)} onClick={() => setSelected(i)} aria-pressed={selected === i}>
          <span style={{ backgroundColor: item.color }} />
          <span>{item.name}</span><small>{Math.round(item.percent)}%</small><strong>{format(item.value)}</strong>
        </button>
      ))}
    </div>
  </figure>;
}
