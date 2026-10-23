import { Button, Checkbox, Input, InputNumber, Select, Space } from 'antd';
import { useState } from 'react';
import type {
  DatasetID,
  FieldDescriptor,
  Filter,
  FilterOp,
  OptionRequest,
  Scalar,
  WidgetDefinition,
} from '@/api/analyticsBoardTypes';
import { useAnalyticsOptions } from '@/hooks/useAnalyticsBoards';
import {
  analyticsDefaultTimeRange,
  analyticsSortSelection,
  interactionTargets,
  opLabels,
} from '@/lib/analyticsControls';
import type { DatasetDescriptor } from '@/api/analyticsBoardTypes';
export function ScopedOptions({
  dataset,
  field,
  value,
  onChange,
}: {
  dataset: DatasetID;
  field: 'well.id' | 'well.ngdu_id' | 'well.department_id';
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [cursor, setCursor] = useState<string>();
  const request: OptionRequest = {
    kind: 'field',
    dataset_id: dataset,
    field_id: field,
    limit: 20,
    ...(search ? { search } : {}),
    ...(cursor ? { cursor } : {}),
  };
  const options = useAnalyticsOptions(request);
  const selected = useAnalyticsOptions(
    value.length
      ? { kind: 'field', dataset_id: dataset, field_id: field, values: value }
      : undefined,
  );
  const merged = new Map(
    [...(selected.data?.items ?? []), ...(options.data?.items ?? [])].map(
      (o) => [o.value, o],
    ),
  );
  return (
    <>
      <Select
        aria-label="Разрешённые значения"
        mode="multiple"
        showSearch
        filterOption={false}
        loading={options.isFetching || selected.isFetching}
        value={value}
        options={[...merged.values()]}
        onSearch={(v) => {
          setSearch(v);
          setCursor(undefined);
        }}
        onChange={onChange}
        notFoundContent={
          options.error
            ? 'Не удалось загрузить значения'
            : 'Нет доступных значений'
        }
      />
      {options.data?.next_cursor ? (
        <Button onClick={() => setCursor(options.data!.next_cursor!)}>
          Следующие варианты
        </Button>
      ) : null}
      {selected.error ? (
        <p role="alert">Выбранные значения больше недоступны</p>
      ) : null}
    </>
  );
}
export function FilterControl({
  value,
  onChange,
  field,
  dataset,
  maxDays = dataset === 'telemetry' ? 31 : 366,
}: {
  value: Filter;
  onChange: (value: Filter) => void;
  field?: FieldDescriptor;
  dataset: DatasetID;
  maxDays?: number;
}) {
  const ops =
    field?.filter_ops ??
    ([
      'eq',
      'in',
      'gt',
      'gte',
      'lt',
      'lte',
      'between',
      'is_null',
      'is_not_null',
    ] as FilterOp[]);
  const number =
    !field ||
    field?.type === 'number' ||
    field?.type === 'integer' ||
    field?.type === 'float';
  function scalar(text: string): Scalar {
    return number && text.trim() !== '' ? Number(text) : text;
  }
  const values = value.values ?? [];
  return (
    <div className="ana-filter">
      <Select
        aria-label="Оператор"
        value={value.op}
        options={ops.map((value) => ({
          value,
          label: opLabels[value] ?? value,
        }))}
        onChange={(op) =>
          onChange({
            op,
            ...(op === 'range'
              ? { range: analyticsDefaultTimeRange(dataset) }
              : ['is_null', 'is_not_null'].includes(op)
                ? {}
                : { values: [] }),
          })
        }
      />
      {value.op === 'range' ? (
        <>
          <Select
            aria-label="Тип периода"
            value={value.range?.kind ?? 'relative_days'}
            options={[
              { value: 'relative_days', label: 'Последние сутки' },
              ...(dataset === 'telemetry'
                ? [
                    {
                      value: 'latest_available_days',
                      label: 'Доступная история',
                    },
                  ]
                : []),
              { value: 'absolute', label: 'Точный период' },
            ]}
            onChange={(kind) =>
              onChange({
                op: 'range',
                range:
                  kind === 'absolute'
                    ? { kind, from: '', to: '' }
                    : { kind, days: dataset === 'telemetry' ? 7 : 30 },
              })
            }
          />
          {value.range?.kind === 'absolute' ? (
            <>
              <Input
                aria-label={
                  field?.type === 'date'
                    ? 'Начало периода YYYY-MM-DD'
                    : 'Начало периода RFC3339'
                }
                type={field?.type === 'date' ? 'date' : 'text'}
                placeholder={
                  field?.type === 'date'
                    ? '2026-10-01'
                    : '2026-10-01T00:00:00+03:00'
                }
                value={value.range.from}
                onChange={(e) =>
                  onChange({
                    ...value,
                    range: {
                      kind: 'absolute',
                      from: e.target.value,
                      to:
                        value.range?.kind === 'absolute' ? value.range.to : '',
                    },
                  })
                }
              />
              <Input
                aria-label={
                  field?.type === 'date'
                    ? 'Конец периода YYYY-MM-DD'
                    : 'Конец периода RFC3339'
                }
                type={field?.type === 'date' ? 'date' : 'text'}
                value={value.range.to}
                onChange={(e) =>
                  onChange({
                    ...value,
                    range: {
                      kind: 'absolute',
                      to: e.target.value,
                      from:
                        value.range?.kind === 'absolute'
                          ? value.range.from
                          : '',
                    },
                  })
                }
              />
            </>
          ) : (
            <InputNumber
              aria-label={`Число суток (1–${maxDays})`}
              precision={0}
              min={1}
              max={maxDays}
              value={value.range?.days ?? 7}
              onChange={(days) =>
                onChange({
                  op: 'range',
                  range: {
                    kind:
                      value.range?.kind === 'latest_available_days'
                        ? 'latest_available_days'
                        : 'relative_days',
                    days: days ?? 1,
                  },
                })
              }
            />
          )}
        </>
      ) : ['is_null', 'is_not_null'].includes(value.op) ? null : field &&
        ['well.id', 'well.ngdu_id', 'well.department_id'].includes(field.id) ? (
        <ScopedOptions
          dataset={dataset}
          field={field.id as 'well.id' | 'well.ngdu_id' | 'well.department_id'}
          value={values.map(String)}
          onChange={(values) => onChange({ ...value, values })}
        />
      ) : field?.type === 'boolean' ? (
        <Select
          aria-label="Значение"
          mode={value.op === 'in' ? 'multiple' : undefined}
          value={
            value.op === 'in'
              ? values.map(String)
              : values[0] === undefined
                ? undefined
                : String(values[0])
          }
          options={[
            { value: 'true', label: 'Да' },
            { value: 'false', label: 'Нет' },
          ]}
          onChange={(v) =>
            onChange({
              ...value,
              values: (Array.isArray(v) ? v : [v]).map((x) => x === 'true'),
            })
          }
        />
      ) : value.op === 'between' ? (
        <Space>
          <Input
            aria-label="От"
            value={String(values[0] ?? '')}
            onChange={(e) =>
              onChange({
                ...value,
                values: [scalar(e.target.value), values[1] ?? null],
              })
            }
          />
          <Input
            aria-label="До"
            value={String(values[1] ?? '')}
            onChange={(e) =>
              onChange({
                ...value,
                values: [values[0] ?? null, scalar(e.target.value)],
              })
            }
          />
        </Space>
      ) : value.op === 'in' ? (
        <Select
          mode="tags"
          aria-label="Значения (Enter для добавления)"
          value={values.map(String)}
          onChange={(v) => onChange({ ...value, values: v.map(scalar) })}
        />
      ) : (
        <Input
          aria-label="Значение"
          value={String(values[0] ?? '')}
          onChange={(e) =>
            onChange({ ...value, values: [scalar(e.target.value)] })
          }
        />
      )}
    </div>
  );
}
export function FieldInteractions({
  widget,
  dataset,
  onChange,
}: {
  widget: WidgetDefinition;
  dataset: DatasetDescriptor;
  onChange: (v: WidgetDefinition) => void;
}) {
  const targets = interactionTargets(widget, dataset);
  function patch(
    target: (typeof targets.filters)[number]['target'],
    change: Partial<WidgetDefinition['interactions'][number]>,
  ) {
    const existing = widget.interactions.find(
      (i) => i.target.kind === target.kind && i.target.id === target.id,
    );
    const item = {
      target,
      can_filter: false,
      can_sort: false,
      ...existing,
      ...change,
    };
    onChange({
      ...widget,
      interactions: [
        ...widget.interactions.filter((i) => i !== existing),
        item,
      ],
    });
  }
  return (
    <details>
      <summary>Фильтры и сортировка при просмотре</summary>
      <p>
        Начальные значения сохраняются только с дашбордом. Разрешения изменения
        независимы.
      </p>
      {targets.filters.map((t) => {
        const item = widget.interactions.find(
          (i) => i.target.kind === t.target.kind && i.target.id === t.target.id,
        );
        const sortable = targets.sorts.some(
          (s) => s.target.kind === t.target.kind && s.target.id === t.target.id,
        );
        return (
          <fieldset key={`${t.target.kind}:${t.target.id}`}>
            <legend>{t.label}</legend>
            <Checkbox
              checked={item?.can_filter ?? false}
              onChange={(e) =>
                patch(t.target, { can_filter: e.target.checked })
              }
            >
              Разрешить фильтр
            </Checkbox>
            {sortable ? (
              <Checkbox
                checked={item?.can_sort ?? false}
                onChange={(e) =>
                  patch(t.target, { can_sort: e.target.checked })
                }
              >
                Разрешить сортировку
              </Checkbox>
            ) : (
              <span>Сортировка недоступна</span>
            )}
            <Checkbox
              checked={!!item?.default_filter}
              onChange={(e) =>
                patch(t.target, {
                  default_filter: e.target.checked
                    ? { op: t.field?.filter_ops[0] ?? 'eq', values: [] }
                    : null,
                })
              }
            >
              Начальный фильтр
            </Checkbox>
            {item?.default_filter ? (
              <>
                <FilterControl
                  dataset={dataset.id}
                  maxDays={dataset.mandatory_constraints.max_days || undefined}
                  field={t.field}
                  value={item.default_filter}
                  onChange={(default_filter) =>
                    patch(t.target, { default_filter })
                  }
                />
                {!item.can_filter ? <small>Закреплён автором</small> : null}
              </>
            ) : null}
          </fieldset>
        );
      })}
      <label>
        Начальный порядок
        <Select
          mode="multiple"
          maxCount={3}
          aria-label="Начальный порядок"
          value={widget.default_sort.map(
            (s) => `${s.target.kind}:${s.target.id}:${s.direction}`,
          )}
          options={targets.sorts.flatMap((t) =>
            ['asc', 'desc'].map((dir) => ({
              value: `${t.target.kind}:${t.target.id}:${dir}`,
              label: `${t.label} ${dir === 'asc' ? '↑' : '↓'}`,
            })),
          )}
          onChange={(values) =>
            onChange({
              ...widget,
              default_sort: analyticsSortSelection(values, targets.sorts),
            })
          }
        />
      </label>
    </details>
  );
}
