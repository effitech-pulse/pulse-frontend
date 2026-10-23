import type {
  QueryResult,
  Scalar,
  WidgetDefinition,
} from '../api/analyticsBoardTypes.ts';
export function formatAnalyticsCell(
  value: Scalar | undefined,
  column = '',
): string {
  const labels: Record<string, string> = {
    norm: 'Норма',
    watch: 'Наблюдение',
    alert: 'Тревога',
    insufficient_data: 'Недостаточно данных',
    insufficient: 'Недостаточно данных',
    error: 'Ошибка',
    scored: 'Оценено',
  };
  if (
    (column.endsWith('.verdict') || column.endsWith('.status')) &&
    typeof value === 'string' &&
    labels[value]
  )
    return labels[value];
  return value === undefined
    ? 'Нет канала'
    : value === null
      ? '—'
      : value === true
        ? 'Да'
        : value === false
          ? 'Нет'
          : String(value);
}
export interface AnalyticsPoint {
  x: string;
  y: Scalar;
  series: string;
  segment: string;
}
/** Only shape server output. Never aggregate, interpolate, truncate or rebin rows. */
export function analyticsChartData(
  widget: WidgetDefinition,
  result: QueryResult,
  timezone = 'Europe/Moscow',
): AnalyticsPoint[] {
  const cols = result.columns;
  const index = (id: string, fallback: number) => {
    const i = cols.findIndex((c) => c.id === id);
    return i < 0 ? fallback : i;
  };
  if (widget.kind === 'histogram') {
    const lo = index('bin_from', 0),
      hi = index('bin_to', 1),
      n = index('count', 2);
    return result.rows.map((row) => ({
      x: `${formatAnalyticsCell(row[lo])} – ${formatAnalyticsCell(row[hi])}`,
      y: row[n],
      series: cols[n]?.label ?? 'Количество',
      segment: '0',
    }));
  }
  const xi = index(
    widget.query.group_by[0]?.field_id ?? widget.query.columns[0],
    0,
  );
  const metrics = widget.query.metrics.length
    ? widget.query.metrics.map((m) => index(m.id, 1))
    : cols.map((_, i) => i).filter((i) => i !== xi);
  const calendarFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  return metrics.flatMap((mi) => {
    let segment = 0;
    let previousTime: string | undefined;
    return result.rows.map((row) => {
      const x = formatAnalyticsCell(row[xi]);
      if (
        widget.kind === 'line' &&
        previousTime &&
        missingBucket(
          previousTime,
          x,
          widget.query.group_by[0]?.bucket,
          calendarFormatter,
        )
      )
        segment++;
      previousTime = x;
      const y = row[mi] ?? null;
      const point = {
        x,
        y,
        series: `${cols[mi]?.label ?? ''}${cols[mi]?.unit ? ` · ${cols[mi].unit}` : ''}`,
        segment: `${mi}:${segment}`,
      };
      if (y === null) segment++;
      return point;
    });
  });
}
/** Decimal integer metrics are displayed exactly in a table, never coerced through IEEE754. */
export function analyticsChartUnavailable(
  widget: WidgetDefinition,
  result: QueryResult,
): string | undefined {
  if (
    widget.kind === 'histogram' &&
    result.columns.some((c) => c.wire_encoding === 'decimal_string')
  )
    return 'Точные целые значения доступны в таблице. График может потерять точность.';
  if (
    analyticsChartData(widget, result).some(
      (p) => p.y !== null && typeof p.y !== 'number',
    )
  )
    return 'Точные значения доступны в таблице. График может потерять точность.';
  return undefined;
}

/** Break only display segments; omitted buckets do not become observed samples. */
function missingBucket(
  previous: string,
  next: string,
  bucket: string | undefined,
  formatter: Intl.DateTimeFormat,
): boolean {
  const a = Date.parse(previous),
    b = Date.parse(next);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return false;
  if (bucket === 'hour') return b - a > 3600000;
  if (!bucket) return false;
  const calendar = (time: number) => {
    const parts = formatter.formatToParts(time);
    const value = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value);
    return { y: value('year'), m: value('month'), d: value('day') };
  };
  const first = calendar(a),
    last = calendar(b);
  if (bucket === 'month') return (last.y - first.y) * 12 + last.m - first.m > 1;
  const days =
    (Date.UTC(last.y, last.m - 1, last.d) -
      Date.UTC(first.y, first.m - 1, first.d)) /
    86400000;
  return days > (bucket === 'week' ? 7 : 1);
}
