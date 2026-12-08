import { useState } from 'react';
import { Link } from 'react-router';
import { cn, formatNumber } from '../../lib/utils.js';

const day = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const weekdayInitial = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' });

/** An even axis maximum (4, 10, 20, 40, 100, ...) so the halfway line is a whole number. */
function niceMax(max) {
  if (max <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 10].map((step) => step * magnitude).find((value) => value >= max);
}

function buildSmoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

/** Smooth area/line chart for daily activity with hover crosshair and tooltip. */
export function TrendAreaChart({ data, series }) {
  const [active, setActive] = useState(null);
  const totals = data.map((row) => series.reduce((total, item) => total + row[item.field], 0));
  const top = niceMax(Math.max(...totals, 0));
  const strokeColor = series.length === 1 ? series[0].color : 'var(--accent)';

  const width = 600;
  const height = 160;
  const padY = 8;
  const usableH = height - padY * 2;
  const count = Math.max(data.length - 1, 1);

  const points = totals.map((val, index) => ({
    x: data.length === 1 ? width / 2 : (index / count) * width,
    y: padY + usableH - (val / top) * usableH,
  }));

  const linePath = buildSmoothPath(points);
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points.at(-1).x.toFixed(2)} ${height} L ${points[0].x.toFixed(2)} ${height} Z`
      : '';

  const shown = active !== null && active < data.length ? active : null;
  const position = shown === null ? 0 : data.length === 1 ? 50 : (shown / count) * 100;

  return (
    <div>
      <div className="flex gap-2.5 pt-2">
        <div className="flex h-40 w-6 flex-col justify-between text-right text-2xs text-muted tabular-nums" aria-hidden>
          {[top, top / 2, 0].map((tick) => (
            <span key={tick} className="-my-1.5 leading-3">{formatNumber(tick)}</span>
          ))}
        </div>

        <div className="relative h-40 min-w-0 flex-1" onPointerLeave={() => setActive(null)}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="size-full overflow-visible"
            aria-hidden
          >
            <defs>
              <linearGradient id="trend-area-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            <line x1="0" y1={padY} x2={width} y2={padY} stroke="var(--line)" strokeDasharray="3 4" strokeWidth="1" />
            <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="var(--line)" strokeDasharray="3 4" strokeWidth="1" />
            <line x1="0" y1={height} x2={width} y2={height} stroke="var(--line-strong)" strokeWidth="1" />

            {areaPath && <path d={areaPath} fill="url(#trend-area-fill)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {shown !== null && (
              <line
                x1={points[shown].x}
                y1={padY}
                x2={points[shown].x}
                y2={height}
                stroke={strokeColor}
                strokeOpacity="0.35"
                strokeDasharray="3 3"
                strokeWidth="1.2"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Active point dot */}
          {shown !== null && (
            <span
              aria-hidden
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-accent/20"
              style={{
                left: `${position}%`,
                top: `${(points[shown].y / height) * 100}%`,
                background: strokeColor,
              }}
            />
          )}

          {/* Invisible hover columns for keyboard & mouse */}
          <div className="absolute inset-0 flex">
            {data.map((row, index) => (
              <button
                key={row.date}
                type="button"
                aria-label={`${day(row.date)}: ${series.map((item) => `${row[item.field]} ${item.title.toLowerCase()}`).join(', ')}`}
                onPointerEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                className="h-full min-w-0 flex-1 cursor-default bg-transparent"
              />
            ))}
          </div>

          {totals.every((value) => value === 0) && (
            <p className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-muted">
              <span className="rounded bg-surface/90 px-2.5 py-1">Nothing in this period yet</span>
            </p>
          )}

          {shown !== null && (
            <div
              className="pointer-events-none absolute bottom-full z-10 -mb-4 rounded-lg border bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-float"
              style={{ left: `${position}%`, translate: `${-position}% 0` }}
            >
              <p className="mb-1 font-semibold">{day(data[shown].date)}</p>
              {series.map((item) => (
                <p key={item.field} className="flex items-center gap-1.5">
                  <span className="size-2 rounded-sm" style={{ background: item.color }} aria-hidden />
                  <span className="text-muted">{item.title}</span>
                  <b className="ml-auto pl-3 tabular-nums">{formatNumber(data[shown][item.field])}</b>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-2 flex justify-between pl-8 text-2xs text-muted">
        <span>{day(data[0].date)}</span>
        <span>{day(data[Math.floor((data.length - 1) / 2)].date)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

/** Last 7 days rounded bar chart with today/peak bar highlighted in accent. */
export function WeeklyBars({ data, measures }) {
  const [active, setActive] = useState(null);
  const week = data.slice(-7);
  const totals = week.map((row) => measures.reduce((sum, m) => sum + row[m.field], 0));
  const max = Math.max(...totals, 1);

  return (
    <div className="flex flex-1 flex-col justify-between pt-2">
      <div className="relative flex h-36 items-end gap-2.5 pt-4" onPointerLeave={() => setActive(null)}>
        {week.map((row, index) => {
          const total = totals[index];
          const isToday = index === week.length - 1;
          const pct = total > 0 ? Math.max((total / max) * 100, 12) : 6;
          return (
            <div key={row.date} className="relative flex h-full flex-1 flex-col items-center justify-end">
              {active === index && (
                <div className="pointer-events-none absolute -top-7 z-10 rounded-md border bg-surface px-2 py-0.5 text-2xs font-semibold whitespace-nowrap shadow-float tabular-nums">
                  {day(row.date)}: {formatNumber(total)}
                </div>
              )}
              <button
                type="button"
                onPointerEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                aria-label={`${day(row.date)}: ${total} actions`}
                className="flex h-full w-full items-end justify-center"
              >
                <span
                  className={cn(
                    'w-full max-w-7 rounded-t-lg transition-all duration-300',
                    isToday
                      ? 'bg-accent shadow-[0_0_16px_color-mix(in_oklab,var(--accent)_40%,transparent)]'
                      : total > 0
                        ? 'bg-muted/35 hover:bg-muted/55'
                        : 'bg-surface-2',
                  )}
                  style={{ height: `${pct}%` }}
                />
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-2.5 flex gap-2.5 text-center text-2xs font-medium">
        {week.map((row, index) => {
          const isToday = index === week.length - 1;
          return (
            <span key={row.date} className={cn('flex-1', isToday ? 'font-bold text-ink' : 'text-muted')}>
              {weekdayInitial(row.date)}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** One column per day, split by measure. All measures are counts, so they share the axis. */
export function StackedColumns({ data, series }) {
  const [active, setActive] = useState(null);
  const totals = data.map((row) => series.reduce((total, item) => total + row[item.field], 0));
  const top = niceMax(Math.max(...totals, 0));
  const shown = active !== null && active < data.length ? active : null;
  const position = shown === null ? 0 : ((shown + 0.5) / data.length) * 100;

  return (
    <div>
      <div className="flex gap-2 pt-1.5">
        <div className="flex h-36 w-6 flex-col justify-between text-right text-2xs text-muted tabular-nums" aria-hidden>
          {[top, top / 2, 0].map((tick) => (
            <span key={tick} className="-my-1.5 leading-3">{formatNumber(tick)}</span>
          ))}
        </div>

        <div className="relative h-36 min-w-0 flex-1" onPointerLeave={() => setActive(null)}>
          <span className="absolute inset-x-0 top-0 border-t border-dashed" aria-hidden />
          <span className="absolute inset-x-0 top-1/2 border-t border-dashed" aria-hidden />
          <div className="absolute inset-0 flex items-end gap-0.5 border-b border-line-strong">
            {data.map((row, index) => (
              <button
                key={row.date}
                type="button"
                aria-label={`${day(row.date)}: ${series.map((item) => `${row[item.field]} ${item.title.toLowerCase()}`).join(', ')}`}
                onPointerEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center rounded-sm hover:bg-surface-2/70"
              >
                <span
                  className={cn('flex w-full max-w-5 flex-col-reverse gap-px overflow-hidden rounded-t transition-[height] duration-500', totals[index] > 0 && 'min-h-0.5')}
                  style={{ height: `${(totals[index] / top) * 100}%` }}
                >
                  {series.map(
                    (item) =>
                      row[item.field] > 0 && (
                        <span key={item.field} className="block min-h-0.5 w-full" style={{ flex: `${row[item.field]} 0 0`, background: item.color }} />
                      ),
                  )}
                </span>
              </button>
            ))}
          </div>
          {totals.every((value) => value === 0) && (
            <p className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-muted">
              <span className="bg-surface px-2">Nothing in this period yet</span>
            </p>
          )}
          {shown !== null && (
            <div
              className="pointer-events-none absolute bottom-full z-10 -mb-8 rounded-md border bg-surface px-2.5 py-1.5 text-xs whitespace-nowrap shadow-float"
              style={{ left: `${position}%`, translate: `${-position}% 0` }}
            >
              <p className="font-semibold">{day(data[shown].date)}</p>
              {series.map((item) => (
                <p key={item.field} className="flex items-center gap-1.5">
                  <span className="size-2 rounded-sm" style={{ background: item.color }} aria-hidden />
                  <span className="text-muted">{item.title}</span>
                  <b className="ml-auto pl-3 tabular-nums">{formatNumber(data[shown][item.field])}</b>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-1.5 flex justify-between pl-8 text-2xs text-muted">
        <span>{day(data[0].date)}</span>
        <span>{day(data[Math.floor((data.length - 1) / 2)].date)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

// a circle of radius 15.9155 is 100 units round, so lengths are percentages
const RADIUS = 15.9155;
const circle = { cx: 18, cy: 18, r: RADIUS, fill: 'none' };

/** Part-to-whole for a few measures, with the numbers written beside it. */
export function Donut({ parts, caption }) {
  const [active, setActive] = useState(null);
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const share = (value) => (total ? (value / total) * 100 : 0);
  const gap = parts.filter((part) => part.value > 0).length > 1 ? 0.8 : 0;
  const focus = parts.find((part) => part.field === active);

  let start = 0;
  const arcs = parts.map((part) => {
    const arc = { ...part, start, length: share(part.value) };
    start += arc.length;
    return arc;
  });

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative size-36" onPointerLeave={() => setActive(null)}>
        <svg viewBox="0 0 36 36" className="size-full -rotate-90" role="img" aria-label={parts.map((part) => `${part.title}: ${part.value}`).join(', ')}>
          <circle {...circle} stroke="var(--surface-2)" strokeWidth="3.6" />
          {arcs.map(
            (arc) =>
              arc.value > 0 && (
                <circle
                  key={arc.field}
                  {...circle}
                  stroke={arc.color}
                  strokeWidth={active === arc.field ? 4.4 : 3.6}
                  strokeDasharray={`${Math.max(arc.length - gap, 0.4)} 100`}
                  strokeDashoffset={-arc.start}
                  opacity={active && active !== arc.field ? 0.4 : 1}
                  onPointerEnter={() => setActive(arc.field)}
                  className="transition-[stroke-width,opacity]"
                />
              ),
          )}
        </svg>
        <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <b className="text-2xl font-semibold">{formatNumber(focus ? focus.value : total)}</b>
          <span className="max-w-20 text-2xs leading-tight text-muted">{focus ? focus.title : caption}</span>
        </p>
      </div>

      <ul className="w-full divide-y">
        {parts.map((part) => (
          <li
            key={part.field}
            onPointerEnter={() => setActive(part.field)}
            onPointerLeave={() => setActive(null)}
            className="flex items-center gap-2 py-1.5 text-xs"
          >
            <span className="size-2 shrink-0 rounded-sm" style={{ background: part.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-muted">{part.title}</span>
            <b className="tabular-nums">{formatNumber(part.value)}</b>
            <span className="w-9 text-right text-muted tabular-nums">{Math.round(share(part.value))}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A single share of 100, for progress. */
export function Ring({ percent }) {
  return (
    <div className="relative size-20 shrink-0" role="meter" aria-label="Site completeness" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 36 36" className="size-full -rotate-90" aria-hidden>
        <circle {...circle} stroke="var(--accent-soft)" strokeWidth="3.4" />
        {percent > 0 && (
          <circle {...circle} stroke="var(--accent)" strokeWidth="3.4" strokeLinecap="round" strokeDasharray={`${percent} 100`} className="transition-[stroke-dasharray] duration-700" />
        )}
      </svg>
      <b className="absolute inset-0 grid place-items-center text-base font-semibold">{percent}%</b>
    </div>
  );
}

/** How many entries each page holds. One measure, so one colour; each column is a link. */
export function CategoryColumns({ items }) {
  const most = Math.max(...items.map((item) => item.value), 1);

  return (
    /* columns follow the width of the card, not of the screen, so names are not cut */
    <div className="@container">
    <ul className="grid grid-cols-2 gap-x-2 gap-y-3 @3xs:grid-cols-3 @sm:grid-cols-4 @2xl:grid-cols-8">
      {items.map((item) => (
        <li key={item.key} className="min-w-0">
          <Link
            to={item.to}
            aria-label={`${item.label}: ${item.value || 'none yet, add one'}`}
            className="group flex h-28 flex-col @2xl:h-52 items-center rounded-md px-0.5 pt-1 pb-1.5 transition-colors hover:bg-surface-2/70"
          >
            <span className={cn('text-sm font-semibold tabular-nums', !item.value && 'text-muted')}>{formatNumber(item.value)}</span>
            <span className="mt-1 flex w-full flex-1 items-end justify-center border-b border-line-strong">
              <span
                className={cn('block w-full max-w-7 rounded-t transition-[height] duration-500', item.value ? 'bg-accent group-hover:opacity-85' : 'bg-line')}
                style={{ height: item.value ? `${Math.max((item.value / most) * 100, 6)}%` : '3px' }}
              />
            </span>
            <span className="mt-1.5 w-full truncate text-center text-2xs text-muted group-hover:text-ink">{item.label}</span>
          </Link>
        </li>
      ))}
    </ul>
    </div>
  );
}

export function DailyTable({ data, columns }) {
  return (
    <details className="text-xs">
      <summary className="w-fit text-xs font-medium text-muted hover:text-ink">View as table</summary>
      <div className="mt-2 max-h-52 overflow-auto">
        <table className="w-full min-w-72 text-left tabular-nums">
          <thead className="sticky top-0 bg-surface text-muted">
            <tr>
              <th className="py-1 font-medium">Date</th>
              {columns.map((column) => (
                <th key={column.field} className="py-1 pr-2 text-right font-medium">
                  {column.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((row) => (
              <tr key={row.date} className="border-t">
                <td className="py-1">{day(row.date)}</td>
                {columns.map((column) => (
                  <td key={column.field} className="py-1 pr-2 text-right">
                    {formatNumber(row[column.field])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
