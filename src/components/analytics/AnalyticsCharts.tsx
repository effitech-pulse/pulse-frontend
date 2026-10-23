import { Line, Column } from '@ant-design/charts';
import { useEffect, useRef, useState } from 'react';
import type { QueryResult, WidgetDefinition } from '@/api/analyticsBoardTypes';
import {
  analyticsChartData,
  formatAnalyticsTime,
} from '@/lib/analyticsRendering';
import { useTheme } from '@/theme/ThemeProvider';
export default function AnalyticsCharts({
  widget,
  result,
  timezone,
}: {
  widget: WidgetDefinition;
  result: QueryResult;
  timezone?: string;
}) {
  const { dark } = useTheme();
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 320, height: 200 });
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: Math.floor(entry.contentRect.width),
        height: Math.max(120, Math.floor(entry.contentRect.height)),
      }),
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const points = analyticsChartData(widget, result, timezone);
  const color = dark ? '#82adff' : '#2f6fed',
    muted = dark ? '#9eafc4' : '#657487',
    border = dark ? '#2d3e53' : '#dce3ea';
  const line = widget.kind === 'line';
  const histogram = widget.kind === 'histogram';
  const data = line
    ? points.map((p) => ({
        ...p,
        x: Number.isFinite(Date.parse(p.x)) ? Date.parse(p.x) : p.x,
      }))
    : points;
  const time = line && data.every((p) => typeof p.x === 'number');
  const multiple = new Set(points.map((p) => p.series)).size > 1;
  const series = [...new Set(points.map((p) => p.series))];
  const timeType =
    result.columns.find((c) => c.id === widget.query.group_by[0]?.field_id)
      ?.type ?? 'timestamp';
  const labelTime = (v: string | number) =>
    formatAnalyticsTime(
      v,
      timezone,
      widget.query.group_by[0]?.bucket,
      timeType,
    );
  const shared = {
    data,
    autoFit: false,
    width: size.width,
    height: size.height,
    xField: 'x',
    yField: 'y',
    animate: false,
    theme: dark ? 'dark' : 'light',
    legend: multiple
      ? { color: { position: 'top' as const } }
      : (false as const),
    axis: {
      x: {
        title: false,
        labelAutoRotate: false,
        labelAutoHide: true,
        labelFill: muted,
        labelOpacity: 1,
        labelFormatter: (v: string | number) =>
          time
            ? labelTime(Number(v))
            : histogram
              ? String(v).split(' – ')[0]
              : String(v),
        tickCount: 5,
      },
      y: {
        title: false,
        labelFill: muted,
        labelOpacity: 1,
        gridStroke: border,
        gridLineDash: [],
        tickCount: 4,
      },
    },
    scale: {
      y: { zero: true },
      color: {
        range: [
          color,
          dark ? '#e8bb69' : '#986714',
          dark ? '#7bcc9e' : '#22734d',
          dark ? '#e5edf7' : '#1d2b3a',
        ],
      },
      ...(time ? { x: { type: 'time' } } : {}),
    },

    tooltip: {
      title: time ? { field: 'x', valueFormatter: labelTime } : 'x',
      items: [
        (datum: { series: string; y: number | null }) => ({
          name: datum.series,
          value: datum.y === null ? '—' : String(datum.y),
        }),
      ],
    },
  };
  return (
    <div
      className="ana-chart"
      ref={container}
      role="img"
      aria-label={`${widget.title}. ${result.columns.map((c) => `${c.label} ${c.unit}`).join(', ')}. Значения доступны в таблице ниже.`}
    >
      {size.width > 0 ? (
        line ? (
          <Line
            {...shared}
            colorField="series"
            seriesField="segment"
            connectNulls={false}
            point={{
              shapeField: 'circle',
              sizeField: 3,
              style: { strokeOpacity: 1, fillOpacity: 1 },
            }}
            style={{
              lineWidth: 2,
              lineDash: (datum: { series: string }) =>
                [
                  [0, 0],
                  [6, 3],
                  [2, 3],
                  [8, 3, 2, 3],
                ][series.indexOf(datum.series) % 4],
            }}
          />
        ) : (
          <Column
            {...shared}
            colorField={histogram ? undefined : 'series'}
            group={!histogram}
            style={{
              ...(histogram ? { fill: color } : {}),
              insetLeft: histogram ? 0 : 2,
              insetRight: histogram ? 0 : 2,
            }}
          />
        )
      ) : null}
    </div>
  );
}
