import { Alert, Button, Input, InputNumber, Modal, Select } from 'antd';
import type {
  Aggregation,
  Catalog,
  DatasetDescriptor,
  Metric,
  Predicate,
  WidgetDefinition,
} from '@/api/analyticsBoardTypes';
import {
  analyticsDefaultTimeRange,
  analyticsWidgetIssueTarget,
  kindLabels,
  profileLabels,
  validateAnalyticsWidget,
} from '@/lib/analyticsControls';
import {
  FieldInteractions,
  FilterControl,
  ScopedOptions,
} from './FieldInteractions';
const aggregationLabels: Record<Aggregation, string> = {
  count_rows: 'Количество строк',
  count: 'Количество значений',
  count_distinct: 'Уникальные значения',
  sum: 'Сумма',
  avg: 'Среднее',
  min: 'Минимум',
  max: 'Максимум',
};
export function WidgetEditor({
  catalog,
  value,
  onChange,
  onPreview,
}: {
  catalog: Catalog;
  value: WidgetDefinition;
  onChange: (value: WidgetDefinition) => void;
  onPreview: (value: WidgetDefinition) => void;
}) {
  const [modal, modalContext] = Modal.useModal();
  const dataset = catalog.datasets.find((d) => d.id === value.query.dataset_id);
  if (!dataset)
    return (
      <Alert type="error" message="Набор отсутствует в текущем каталоге" />
    );
  const q = value.query;
  const fields = dataset.fields.filter((f) => !f.is_set);
  const errors = validateAnalyticsWidget(value, catalog);
  const setQuery = (patch: Partial<typeof q>) =>
    onChange({ ...value, query: { ...q, ...patch } });
  function reset(dataset: DatasetDescriptor, kind: WidgetDefinition['kind']) {
    modal.confirm({
      autoFocusButton: 'cancel',
      title: 'Сбросить несовместимые настройки?',
      content:
        'Выбранные поля, условия и разрешения будут сброшены. Отмена сохранит черновик.',
      okText: 'Сбросить',
      cancelText: 'Отмена',
      onOk: () =>
        onChange({
          ...value,
          kind,
          query: {
            dataset_id: dataset.id,
            mode:
              kind === 'table'
                ? 'rows'
                : kind === 'histogram'
                  ? 'histogram'
                  : 'aggregate',
            columns:
              kind === 'table'
                ? dataset.fields
                    .filter((f) => !f.is_set)
                    .slice(0, 6)
                    .map((f) => f.id)
                : [],
            group_by: [],
            metrics: [],
            where: dataset.mandatory_constraints.time_field
              ? [
                  {
                    target: {
                      kind: 'field',
                      id: dataset.mandatory_constraints.time_field,
                    },
                    filter: {
                      op: 'range',
                      range: analyticsDefaultTimeRange(dataset.id),
                    },
                  },
                ]
              : [],
            having: [],
            ...(dataset.read_profiles[0]
              ? { read_profile: dataset.read_profiles[0].id }
              : {}),
          },
          interactions: [],
          default_sort: [],
        }),
    });
  }
  function updateMetric(i: number, patch: Partial<Metric>) {
    setQuery({
      metrics: q.metrics.map((m, j) => (j === i ? { ...m, ...patch } : m)),
    });
  }
  const well = q.where.find((p) => p.target.id === 'well.id');
  const time = q.where.find((p) => p.target.id === 'telemetry.timestamp');
  const fixed = (id: string, filter: Predicate['filter']) =>
    setQuery({
      where: [
        ...q.where.filter((p) => p.target.id !== id),
        { target: { kind: 'field', id }, filter },
      ],
    });
  return (
    <div
      className="ana-editor-form"
      id="ana-widget-query"
      role="group"
      tabIndex={-1}
      aria-invalid={!!errors.length}
      aria-describedby={errors.length ? 'ana-widget-errors' : undefined}
    >
      {modalContext}
      <h2>Данные и отображение</h2>
      <p className="ana-small">Один набор данных на виджет</p>
      <label>
        Название виджета
        <Input
          id="ana-widget-title"
          aria-invalid={errors.some((e) => e.startsWith('Название'))}
          aria-describedby={
            errors.some((e) => e.startsWith('Название'))
              ? 'ana-widget-errors'
              : undefined
          }
          value={value.title}
          maxLength={120}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </label>
      <label>
        Набор данных
        <Select
          aria-label="Набор данных"
          value={dataset.id}
          options={catalog.datasets.map((d) => ({
            value: d.id,
            label:
              d.availability === 'available'
                ? d.label
                : `${d.label} · ${d.reason}`,
            disabled: d.availability !== 'available',
          }))}
          onChange={(id) =>
            reset(catalog.datasets.find((d) => d.id === id)!, value.kind)
          }
        />
      </label>
      <label>
        Вид
        <Select
          aria-label="Вид"
          value={value.kind}
          options={Object.entries(kindLabels).map(([value, label]) => ({
            value,
            label,
          }))}
          onChange={(kind) => reset(dataset, kind)}
        />
      </label>
      {dataset.read_profiles.length ? (
        <label>
          Профиль чтения
          <Select
            value={q.read_profile}
            options={dataset.read_profiles.map((p) => ({
              value: p.id,
              label: profileLabels[p.id] ?? p.label,
            }))}
            onChange={(read_profile) => setQuery({ read_profile })}
          />
          <small>
            Наличие каналов у выбранной скважины проверяется сервером.
          </small>
        </label>
      ) : null}
      {dataset.id === 'telemetry' ? (
        <>
          <label>
            Скважина · ID Pulse
            <ScopedOptions
              dataset="telemetry"
              field="well.id"
              value={well?.filter.values?.map(String) ?? []}
              onChange={(values) =>
                fixed('well.id', { op: 'eq', values: values.slice(-1) })
              }
            />
          </label>
          <label>
            Период · до 31 суток
            <FilterControl
              dataset="telemetry"
              field={fields.find((f) => f.id === 'telemetry.timestamp')}
              value={
                time?.filter ?? {
                  op: 'range',
                  range: { kind: 'latest_available_days', days: 7 },
                }
              }
              onChange={(filter) => fixed('telemetry.timestamp', filter)}
            />
          </label>
          <div className="ana-callout">
            Одна скважина и 1–8 каналов на виджет. Уставки исключены. Для другой
            скважины добавьте отдельный виджет.
          </div>
        </>
      ) : null}
      {value.kind === 'table' ? (
        <label>
          Режим таблицы
          <Select
            value={q.mode}
            options={[
              { value: 'rows', label: 'Строки' },
              { value: 'aggregate', label: 'Сгруппированные результаты' },
            ]}
            onChange={(mode) =>
              setQuery({ mode, columns: [], group_by: [], metrics: [] })
            }
          />
        </label>
      ) : null}
      {q.mode === 'rows' ? (
        <label>
          Столбцы
          <Select
            mode="multiple"
            id="ana-widget-columns"
            aria-invalid={errors.some((e) => e.includes('столбц'))}
            aria-describedby={
              errors.some((e) => e.includes('столбц'))
                ? 'ana-widget-errors'
                : undefined
            }
            value={q.columns}
            maxCount={catalog.limits.columns}
            options={fields.map((f) => ({
              value: f.id,
              label: `${f.label}${f.unit ? ` · ${f.unit}` : ''}`,
            }))}
            onChange={(columns) => setQuery({ columns })}
          />
        </label>
      ) : null}
      {q.mode === 'aggregate' ? (
        <>
          <label>
            Группировка
            <Select
              mode="multiple"
              id="ana-widget-group"
              aria-invalid={errors.some(
                (e) => analyticsWidgetIssueTarget(e) === 'ana-widget-group',
              )}
              aria-describedby={
                errors.some(
                  (e) => analyticsWidgetIssueTarget(e) === 'ana-widget-group',
                )
                  ? 'ana-widget-errors'
                  : undefined
              }
              value={q.group_by.map((g) => g.field_id)}
              maxCount={
                value.kind === 'category_bar'
                  ? 1
                  : value.kind === 'kpi'
                    ? 0
                    : catalog.limits.dimensions
              }
              disabled={value.kind === 'kpi'}
              options={fields
                .filter((f) => f.groupable)
                .map((f) => ({ value: f.id, label: f.label }))}
              onChange={(ids) =>
                setQuery({
                  group_by: ids.map((field_id) => ({
                    field_id,
                    ...(fields.find((f) => f.id === field_id)?.buckets?.length
                      ? {
                          bucket: fields.find((f) => f.id === field_id)!
                            .buckets![0],
                        }
                      : {}),
                  })),
                })
              }
            />
          </label>
          {q.group_by
            .filter(
              (g) => fields.find((f) => f.id === g.field_id)?.buckets?.length,
            )
            .map((g) => (
              <label key={g.field_id}>
                Временной шаг · {fields.find((f) => f.id === g.field_id)?.label}
                <Select
                  value={g.bucket}
                  options={fields
                    .find((f) => f.id === g.field_id)!
                    .buckets!.map((value) => ({
                      value,
                      label: {
                        hour: '1 час',
                        day: 'День',
                        week: 'Неделя',
                        month: 'Месяц',
                      }[value],
                    }))}
                  onChange={(bucket) =>
                    setQuery({
                      group_by: q.group_by.map((x) =>
                        x === g ? { ...g, bucket } : x,
                      ),
                    })
                  }
                />
              </label>
            ))}
          <h3>Показатели</h3>
          {q.metrics.map((m, i) => (
            <fieldset key={i}>
              <legend>Показатель {i + 1}</legend>
              <label>
                Имя результата
                <Input
                  value={m.id}
                  onChange={(e) => updateMetric(i, { id: e.target.value })}
                />
              </label>
              <label>
                Расчёт
                <Select
                  value={m.op}
                  options={(
                    [
                      'count_rows',
                      ...(m.field_id
                        ? (fields.find((f) => f.id === m.field_id)
                            ?.allowed_aggregations ?? [])
                        : [
                            'count',
                            'count_distinct',
                            'sum',
                            'avg',
                            'min',
                            'max',
                          ]),
                    ] as Aggregation[]
                  ).map((value) => ({
                    value,
                    label: aggregationLabels[value],
                  }))}
                  onChange={(op) =>
                    updateMetric(i, {
                      op,
                      ...(op === 'count_rows' ? { field_id: undefined } : {}),
                    })
                  }
                />
              </label>
              {m.op !== 'count_rows' ? (
                <label>
                  Поле показателя
                  <Select
                    value={m.field_id}
                    options={fields
                      .filter((f) => f.allowed_aggregations.includes(m.op))
                      .map((f) => ({
                        value: f.id,
                        label: `${f.label}${f.unit ? ` · ${f.unit}` : ''}`,
                      }))}
                    onChange={(field_id) => updateMetric(i, { field_id })}
                  />
                </label>
              ) : null}
              <Button
                danger
                onClick={() =>
                  setQuery({ metrics: q.metrics.filter((_, j) => i !== j) })
                }
              >
                Удалить показатель
              </Button>
            </fieldset>
          ))}
          <Button
            disabled={
              q.metrics.length >=
              (value.kind === 'kpi' ? 1 : catalog.limits.metrics)
            }
            onClick={() =>
              setQuery({
                metrics: [
                  ...q.metrics,
                  { id: `metric_${q.metrics.length + 1}`, op: 'count_rows' },
                ],
              })
            }
          >
            Добавить показатель
          </Button>
        </>
      ) : null}
      {value.kind === 'histogram' ? (
        <>
          <label>
            Числовое поле
            <Select
              value={q.histogram?.field_id}
              options={fields
                .filter((f) => ['number', 'integer'].includes(f.type))
                .map((f) => ({ value: f.id, label: f.label }))}
              onChange={(field_id) =>
                setQuery({
                  histogram: {
                    field_id,
                    bin_count: q.histogram?.bin_count ?? 20,
                  },
                })
              }
            />
          </label>
          <label>
            Число интервалов
            <InputNumber
              min={catalog.limits.histogram_min}
              max={catalog.limits.histogram_max}
              value={q.histogram?.bin_count ?? 20}
              onChange={(n) =>
                setQuery({
                  histogram: {
                    field_id: q.histogram?.field_id ?? '',
                    bin_count: n ?? 20,
                  },
                })
              }
            />
          </label>
          <small>
            Все интервалы вычисляет сервер по полной разрешённой выборке.
          </small>
        </>
      ) : null}
      <details>
        <summary>Фиксированные условия автора</summary>
        <PredicateEditor
          dataset={dataset}
          metrics={q.metrics}
          value={q.where.filter(
            (p) =>
              !(
                dataset.id === 'telemetry' &&
                ['well.id', 'telemetry.timestamp'].includes(p.target.id)
              ),
          )}
          onChange={(where) =>
            setQuery({
              where: [
                ...q.where.filter(
                  (p) =>
                    dataset.id === 'telemetry' &&
                    ['well.id', 'telemetry.timestamp'].includes(p.target.id),
                ),
                ...where,
              ],
            })
          }
        />
        {q.mode === 'aggregate' ? (
          <PredicateEditor
            aggregate
            dataset={dataset}
            metrics={q.metrics}
            value={q.having}
            onChange={(having) => setQuery({ having })}
          />
        ) : null}
      </details>
      <FieldInteractions widget={value} dataset={dataset} onChange={onChange} />
      {errors.length ? (
        <div id="ana-widget-errors" tabIndex={-1} role="alert">
          <Alert
            type="warning"
            message="Проверьте настройки"
            description={
              <ul>
                {errors.map((e) => (
                  <li key={e}>
                    <a
                      href={`#${analyticsWidgetIssueTarget(e)}`}
                      onClick={(event) => {
                        event.preventDefault();
                        document
                          .getElementById(analyticsWidgetIssueTarget(e))
                          ?.focus();
                      }}
                    >
                      {e}
                    </a>
                  </li>
                ))}
              </ul>
            }
          />
        </div>
      ) : null}
      <Button disabled={!!errors.length} onClick={() => onPreview(value)}>
        Предпросмотр
      </Button>
    </div>
  );
}
function PredicateEditor({
  dataset,
  value,
  onChange,
  metrics,
  aggregate = false,
}: {
  dataset: DatasetDescriptor;
  value: Predicate[];
  metrics: Metric[];
  onChange: (p: Predicate[]) => void;
  aggregate?: boolean;
}) {
  const options = aggregate
    ? metrics.map((m) => ({ value: m.id, label: m.id }))
    : dataset.fields
        .filter((f) => !f.is_set && f.filter_ops.length)
        .map((f) => ({ value: f.id, label: f.label }));
  return (
    <>
      <h3>{aggregate ? 'Условия результата' : 'Условия строк'}</h3>
      {value.map((p, i) => (
        <fieldset key={i}>
          <label>
            Поле условия
            <Select
              value={p.target.id}
              options={options}
              onChange={(id) =>
                onChange(
                  value.map((x, j) =>
                    i === j
                      ? {
                          target: { kind: aggregate ? 'metric' : 'field', id },
                          filter: {
                            op: aggregate
                              ? 'eq'
                              : dataset.fields.find((f) => f.id === id)!
                                  .filter_ops[0],
                            values: [],
                          },
                        }
                      : x,
                  ),
                )
              }
            />
          </label>
          <FilterControl
            dataset={dataset.id}
            field={
              aggregate
                ? undefined
                : dataset.fields.find((f) => f.id === p.target.id)
            }
            value={p.filter}
            onChange={(filter) =>
              onChange(value.map((x, j) => (j === i ? { ...p, filter } : x)))
            }
          />
          <Button
            danger
            onClick={() => onChange(value.filter((_, j) => j !== i))}
          >
            Удалить условие
          </Button>
        </fieldset>
      ))}
      <Button
        disabled={!options.length || value.length >= 20}
        onClick={() =>
          onChange([
            ...value,
            {
              target: {
                kind: aggregate ? 'metric' : 'field',
                id: options[0].value,
              },
              filter: {
                op: aggregate
                  ? 'eq'
                  : dataset.fields.find((f) => f.id === options[0].value)!
                      .filter_ops[0],
                values: [],
              },
            },
          ])
        }
      >
        Добавить условие
      </Button>
    </>
  );
}
