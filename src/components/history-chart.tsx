'use client';

import { useId, useState } from 'react';
import type { ChartPoint } from '@/lib/invernadero-api';

export function HistoryChart({ data, label, unit, compact = false }: { data: ChartPoint[]; label: string; unit: string; compact?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);
  const chartId = useId().replace(/:/g, '');
  const values = data.map(point => point.valor);
  const percent = unit === '%';
  const low = percent ? 0 : Math.min(...values, 0);
  const high = percent ? 100 : Math.max(...values, 1);
  const range = high - low || 1;
  const min = percent ? 0 : low - range * .12;
  const max = percent ? 100 : high + range * .12;
  const width = 960, height = compact ? 142 : 260;
  const left = 54, right = 16, top = 16, bottom = compact ? 25 : 34;
  const x = (index: number) => left + index / Math.max(data.length - 1, 1) * (width - left - right);
  const y = (value: number) => top + (1 - (value - min) / (max - min || 1)) * (height - top - bottom);
  const path = data.map((point, index) => `${index ? 'L' : 'M'} ${x(index).toFixed(2)} ${y(point.valor).toFixed(2)}`).join(' ');
  const area = data.length > 1 ? `${path} L ${x(data.length - 1)} ${height - bottom} L ${x(0)} ${height - bottom} Z` : '';
  const ticks = [0, 1, 2, 3].map(index => max - (max - min) * index / 3);
  const focused = hover === null ? undefined : data[hover];
  const expanded = pinned;
  const labelIndexes = [...new Set(data.length <= 1 ? [0] : [0, Math.round((data.length - 1) / 2), data.length - 1])];
  const tickLabel = (period: string) => {
    const date = new Date(period);
    return Number.isNaN(date.getTime()) ? period : new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' }).format(date);
  };
  return <div className={`chart ${compact ? 'chart-compact' : 'chart-history'} ${expanded ? 'chart-expanded' : ''}`} onPointerLeave={() => { if (!pinned) setHover(null); }}>
    {pinned ? <button type="button" className="chart-close" aria-label="Cerrar gráfica ampliada" onClick={() => setPinned(false)}>Cerrar</button> : null}
    {expanded ? <div className="chart-expanded-heading"><strong>{label}</strong><span>Unidad: {unit} · Eje horizontal: hora</span></div> : null}
    {data.length ? <>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Gráfica de ${label} en ${unit}, promedios por hora`} onClick={() => setPinned(value => !value)} onPointerMove={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const relative = (event.clientX - bounds.left) / bounds.width;
        const index = Math.round(relative * (data.length - 1));
        setHover(Math.max(0, Math.min(data.length - 1, index)));
      }} onPointerLeave={() => setHover(null)}>
        <defs><linearGradient id={`chart-area-${chartId}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#39cf83" stopOpacity=".2"/><stop offset="100%" stopColor="#39cf83" stopOpacity="0"/></linearGradient></defs>
        {ticks.map((tick, index) => <g key={index}><line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className="chart-grid"/><text x="0" y={y(tick) + 4}>{tick.toLocaleString('es-MX', { maximumFractionDigits: 1 })}</text></g>)}
        {area ? <path d={area} fill={`url(#chart-area-${chartId})`}/> : null}
        {data.length > 1 ? <path d={path} className="chart-line"/> : data.length === 1 ? <circle cx={x(0)} cy={y(data[0].valor)} r={expanded ? 9 : 5} className="chart-dot"/> : null}
        {focused ? <circle cx={x(hover!)} cy={y(focused.valor)} r={expanded ? 9 : 5} className="chart-dot"/> : null}
        {(!compact || expanded) ? labelIndexes.map((index, position) => <text key={index} x={x(index)} y={height - 5} textAnchor={position === 0 ? 'start' : position === labelIndexes.length - 1 ? 'end' : 'middle'}>{tickLabel(data[index].periodo)}</text>) : null}
        {expanded ? <><text x={left} y={top - 3} className="chart-axis-label">{unit}</text><text x={width - right} y={height - 5} textAnchor="end" className="chart-axis-label">hora</text></> : null}
      </svg>
      {focused ? <output className="chart-tooltip">{tickLabel(focused.periodo)} · {focused.valor.toLocaleString('es-MX')} {unit}</output> : null}
    </> : <div className="empty-state"><strong>No hay lecturas en este intervalo.</strong></div>}
  </div>;
}
