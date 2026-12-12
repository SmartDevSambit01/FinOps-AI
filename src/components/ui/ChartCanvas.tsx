import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  DoughnutController,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';

Chart.register(
  ArcElement, BarController, BarElement, CategoryScale, DoughnutController,
  Legend, LineController, LineElement, LinearScale, PointElement, Tooltip
);
Chart.defaults.font.family = '"Plus Jakarta Sans", system-ui, sans-serif';
Chart.defaults.color = '#6f6f82';
Chart.defaults.borderColor = '#e5e7eb';
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.plugins.legend.display = false;
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) Chart.defaults.animation = false;

interface Props {
  config: ChartConfiguration<any>;
  label: string;
  /** Same numbers as the chart: read by screen readers, and redraws the chart when they change. */
  rows: [string, string][];
  className?: string;
}

export const ChartCanvas: React.FC<Props> = ({ config, label, rows, className = 'h-64' }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(rows);

  useEffect(() => {
    const chart = new Chart(ref.current!, config);
    return () => chart.destroy();
    // config is rebuilt on every render; `key` tracks the data inside it.
  }, [key]);

  return (
    <div className={`relative ${className}`}>
      <canvas ref={ref} role="img" aria-label={label} />
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {rows.map(([name, value]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
