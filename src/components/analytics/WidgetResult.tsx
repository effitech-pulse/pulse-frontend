import { lazy, Suspense } from 'react';
import { Alert, Button, Empty, Spin } from 'antd';
import type { QueryResult, WidgetDefinition } from '@/api/analyticsBoardTypes';
import {
  analyticsChartUnavailable,
  formatAnalyticsCell,
} from '@/lib/analyticsRendering';
import { profileLabels } from '@/lib/analyticsControls';
const Charts = lazy(() => import('./AnalyticsCharts'));
export type WidgetResultState =
  | 'loading'
  | 'ready'
  | 'empty'
  | 'error'
  | 'insufficient'
  | 'forbidden'
  | 'incomplete';
export function WidgetResult({
  widget,
  result,
  state,
  onRetry,
  requestId,
  timezone,
}: {
  widget: WidgetDefinition;
  result?: QueryResult;
  state: WidgetResultState;
  onRetry?: () => void;
  requestId?: string;
  timezone?: string;
}) {
  if (state === 'loading')
    return (
      <div className="ana-loading" role="status" aria-busy="true">
        <Spin />
        <span>Загрузка данных…</span>
      </div>
    );
  if (state === 'forbidden')
    return (
      <Alert
        type="warning"
        message="Данные недоступны. Проверьте доступ заново."
      />
    );
  if (state === 'insufficient')
    return (
      <Alert
        type="info"
        message="Недостаточно данных"
        description="— · Недостаточность не означает нормальное состояние."
      />
    );
  if (
    state === 'incomplete' ||
    (result?.next_cursor && widget.kind !== 'table') ||
    (result && result.meta.completeness !== 'complete')
  )
    return (
      <Alert
        type="warning"
        message="Сузьте период или выборку"
        description="Полный результат недоступен; частичный агрегат не показан."
      />
    );
  if (state === 'error')
    return (
      <Alert
        type="error"
        message="Не удалось получить данные"
        description={requestId ? `Код обращения: ${requestId}` : undefined}
        action={
          onRetry ? (
            <Button onClick={onRetry}>Повторить запрос</Button>
          ) : undefined
        }
      />
    );
  if (!result) return <p>Настройте виджет и запустите предпросмотр</p>;
  const table = (
    <div
      className="ana-table-scroll"
      role="region"
      aria-label={`Данные: ${widget.title}`}
      tabIndex={0}
    >
      <table>
        <caption className="ana-sr-only">
          {widget.title} · серверный результат
        </caption>
        <thead>
          <tr>
            {result.columns.map((c) => (
              <th key={c.id} scope="col">
                {c.label}
                {c.unit ? ` · ${c.unit}` : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row, ri) => (
            <tr key={ri}>
              {result.columns.map((c, ci) => (
                <td key={c.id} data-numeric={typeof row[ci] === 'number'}>
                  {formatAnalyticsCell(row[ci], c.id)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const resolution: Record<string, string> = {
    hour: '1 час',
    day: '1 день',
    week: 'Неделя',
    month: 'Месяц',
    sample: 'Отсчёты',
    second: '1 секунда',
    minute: '1 минута',
    rows: 'Строки',
  };
  const datasets: Record<string, string> = {
    wells: 'Скважины',
    incidents: 'Зарегистрированные отказы',
    manual_checks: 'Сохранённые проверки периода',
    cohort_outcomes: 'Сохранённый результат фонда',
    telemetry: 'Телеметрия',
  };
  const empty = result.rows.length === 0;
  const chartUnavailable =
    widget.kind === 'table' || widget.kind === 'kpi'
      ? undefined
      : analyticsChartUnavailable(widget, result);
  const value = result.rows[0]?.[0];
  const periods =
    widget.query.where?.flatMap((p) => {
      const r = p.filter.range;
      return r
        ? [
            r.kind === 'absolute'
              ? `${r.from} — ${r.to}`
              : `Последние ${r.days} суток${r.kind === 'latest_available_days' ? ' доступной истории' : ''}`,
          ]
        : [];
    }) ?? [];
  const units = [...new Set(result.columns.map((c) => c.unit).filter(Boolean))];
  return (
    <div className="ana-result">
      <p className="ana-small">
        {datasets[result.meta.dataset_id] ?? result.meta.dataset_id}
        {result.meta.read_profile
          ? ` · ${profileLabels[result.meta.read_profile] ?? result.meta.read_profile}`
          : ''}
      </p>
      {periods.length || units.length ? (
        <p className="ana-small">{[...periods, ...units].join(' · ')}</p>
      ) : null}
      {empty ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Нет строк по текущим фильтрам"
        />
      ) : widget.kind === 'kpi' ? (
        <>
          <div className="ana-kpi">{formatAnalyticsCell(value)}</div>
          {value === null ? <p>Нет данных</p> : null}
        </>
      ) : widget.kind === 'table' ? (
        table
      ) : chartUnavailable ? (
        <>
          <Alert type="info" message={chartUnavailable} />
          {table}
        </>
      ) : (
        <>
          <Suspense
            fallback={<div className="ana-loading">Загрузка графика…</div>}
          >
            <Charts widget={widget} result={result} timezone={timezone} />
          </Suspense>
          <details>
            <summary>Показать таблицу данных</summary>
            {table}
          </details>
        </>
      )}
      {widget.kind !== 'table' ? (
        <p className="ana-small">
          Валидных: {result.meta.valid_count} · Нет значения:{' '}
          {result.meta.null_count} · Нет канала: {result.meta.absent_count}
          {widget.kind === 'histogram'
            ? ' · Интервалы рассчитаны сервером'
            : widget.kind === 'line'
              ? ' · Разрыв — нет значения'
              : ''}
        </p>
      ) : null}
      <details className="ana-metadata">
        <summary>
          {resolution[result.meta.input_resolution] ??
            result.meta.input_resolution ??
            'Разрешение не указано'}{' '}
          · Обновлено{' '}
          {new Date(result.meta.generated_at).toLocaleString('ru-RU')}
        </summary>
        <dl>
          {Object.entries({
            Набор: result.meta.dataset_id,
            'Профиль чтения':
              profileLabels[result.meta.read_profile] ??
              result.meta.read_profile,
            'Основа расчёта': result.meta.aggregation_basis,
            Источник: result.meta.lineage,
            'Версия источника': result.meta.source_version,
            'Паспорт скважины': result.meta.metadata_temporal_semantics,
            'Расчёт фонда': result.meta.cohort_run_id ?? 'Нет',
            'Дата расчёта': result.meta.cohort_as_of ?? 'Нет',
            Валидных: result.meta.valid_count,
            'Нет значения': result.meta.null_count,
            'Нет канала': result.meta.absent_count,
            Маркеров: result.meta.marker_count,
          }).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{String(v)}</dd>
            </div>
          ))}
        </dl>
        {result.meta.channels?.map((c) => (
          <p key={c.channel}>
            {c.channel}: валидных {c.valid_count}, null {c.null_count},
            отсутствуют {c.absent_count}, маркеров {c.marker_count}
          </p>
        ))}
        {result.meta.warnings?.map((w) => (
          <p key={w}>{w}</p>
        ))}
      </details>
      {result.meta.read_profile === 'archive_overlay' ? (
        <p className="ana-small">
          Архивные часовые отсчёты с правой меткой. Среднее и экстремумы — по
          доступным отсчётам; источник смешанный или неизвестен.
        </p>
      ) : null}
    </div>
  );
}
