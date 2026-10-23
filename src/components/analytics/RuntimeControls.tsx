import { useEffect, useState } from 'react';
import { Button, Select } from 'antd';
import type {
  DatasetDescriptor,
  Runtime,
  WidgetDefinition,
} from '@/api/analyticsBoardTypes';
import { analyticsCanonical } from '@/lib/analyticsSubmission';
import {
  analyticsSortSelection,
  analyticsRuntimeValid,
  clearAnalyticsRuntime,
} from '@/lib/analyticsControls';
import { FilterControl } from './FieldInteractions';
export function RuntimeControls({
  widget,
  dataset,
  value: applied,
  onChange,
}: {
  widget: WidgetDefinition;
  dataset: DatasetDescriptor;
  value: Runtime;
  onChange: (v: Runtime) => void;
}) {
  const [applyError, setApplyError] = useState(false);
  const [value, setPending] = useState(applied);
  const appliedKey = analyticsCanonical(applied);
  useEffect(() => setPending(applied), [appliedKey]);
  const valid = analyticsRuntimeValid(widget, value, dataset);
  const sorts = ['table', 'category_bar'].includes(widget.kind)
    ? widget.interactions.filter((i) => i.can_sort)
    : [];
  if (
    !sorts.length &&
    !widget.interactions.some((i) => i.can_filter || i.default_filter)
  )
    return null;
  return (
    <details className="ana-runtime">
      <summary>Фильтры виджета · временные</summary>
      {widget.interactions
        .filter((i) => i.can_filter || i.default_filter)
        .map((i) => {
          const f = dataset.fields.find((f) => f.id === i.target.id);
          const runtime = value.filters.find(
            (v) =>
              v.target.kind === i.target.kind && v.target.id === i.target.id,
          );
          const active = runtime ? runtime.filter : i.default_filter;
          const set = (filter: typeof active) =>
            setPending({
              ...value,
              filters: [
                ...value.filters.filter(
                  (v) =>
                    v.target.kind !== i.target.kind ||
                    v.target.id !== i.target.id,
                ),
                { target: i.target, filter: filter ?? null },
              ],
            });
          return (
            <fieldset key={`${i.target.kind}:${i.target.id}`}>
              <legend>{f?.label ?? i.target.id}</legend>
              {i.can_filter ? (
                <>
                  <Button
                    onClick={() =>
                      set(
                        active
                          ? null
                          : { op: f?.filter_ops[0] ?? 'eq', values: [] },
                      )
                    }
                  >
                    {active ? 'Снять фильтр' : 'Добавить фильтр'}
                  </Button>
                  {active ? (
                    <FilterControl
                      dataset={dataset.id}
                      maxDays={
                        dataset.mandatory_constraints.max_days || undefined
                      }
                      field={f}
                      value={active}
                      onChange={set}
                    />
                  ) : null}
                </>
              ) : (
                <p>
                  Закреплён автором · {active?.op}{' '}
                  {active?.values?.map(String).join(', ')}
                </p>
              )}
            </fieldset>
          );
        })}
      {widget.default_sort
        .filter(
          (s) =>
            !sorts.some(
              (i) =>
                i.target.kind === s.target.kind && i.target.id === s.target.id,
            ),
        )
        .map((s) => (
          <p key={`${s.target.kind}:${s.target.id}`}>
            Начальный порядок {s.target.id} · закреплён автором
          </p>
        ))}
      {sorts.length ? (
        <label>
          Порядок строк
          <Select
            aria-label="Временная сортировка"
            mode="multiple"
            maxCount={3}
            value={(
              value.sorts ??
              widget.default_sort.filter((s) =>
                sorts.some(
                  (i) =>
                    i.target.kind === s.target.kind &&
                    i.target.id === s.target.id,
                ),
              )
            ).map((s) => `${s.target.kind}:${s.target.id}:${s.direction}`)}
            options={sorts.flatMap((i) =>
              ['asc', 'desc'].map((d) => ({
                value: `${i.target.kind}:${i.target.id}:${d}`,
                label: `${dataset.fields.find((f) => f.id === i.target.id)?.label ?? i.target.id} ${d === 'asc' ? '↑' : '↓'}`,
              })),
            )}
            onChange={(values) =>
              setPending({
                ...value,
                sorts: analyticsSortSelection(
                  values,
                  sorts.map((i) => ({ target: i.target, label: i.target.id })),
                ),
              })
            }
          />
        </label>
      ) : null}
      <div className="ana-actions">
        <Button onClick={() => onChange({ filters: [] })}>
          Сбросить к начальным
        </Button>
        <Button onClick={() => onChange(clearAnalyticsRuntime(widget))}>
          Очистить изменяемые
        </Button>
      </div>
      {!valid || applyError ? (
        <p role="alert">
          Проверьте фильтры и сортировку: до трёх разных разрешённых целей.
        </p>
      ) : null}
      <Button
        type="primary"
        disabled={!valid}
        onClick={() => {
          try {
            onChange(value);
            setApplyError(false);
          } catch {
            setApplyError(true);
          }
        }}
      >
        Применить временные настройки
      </Button>
      <small>Изменения не сохраняются в дашборде.</small>
    </details>
  );
}
