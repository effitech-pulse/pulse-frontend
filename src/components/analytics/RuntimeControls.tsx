import { useEffect, useState } from 'react';
import { Button, Select } from 'antd';
import type {
  DatasetDescriptor,
  Runtime,
  WidgetDefinition,
} from '@/api/analyticsBoardTypes';
import { analyticsCanonical } from '@/lib/analyticsSubmission';
import {
  analyticsFilterValid,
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
  const [value, setPending] = useState(applied);
  const appliedKey = analyticsCanonical(applied);
  useEffect(() => setPending(applied), [appliedKey]);
  const valid = value.filters.every(
    (f) =>
      !f.filter ||
      analyticsFilterValid(
        f.filter,
        dataset.fields.find((d) => d.id === f.target.id),
      ),
  );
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
      {sorts.length ? (
        <label>
          Порядок строк
          <Select
            aria-label="Временная сортировка"
            mode="multiple"
            value={(value.sorts ?? widget.default_sort).map(
              (s) => `${s.target.kind}:${s.target.id}:${s.direction}`,
            )}
            options={sorts.flatMap((i) =>
              ['asc', 'desc'].map((d) => ({
                value: `${i.target.kind}:${i.target.id}:${d}`,
                label: `${dataset.fields.find((f) => f.id === i.target.id)?.label ?? i.target.id} ${d === 'asc' ? '↑' : '↓'}`,
              })),
            )}
            onChange={(values) =>
              setPending({
                ...value,
                sorts: values.map((v) => {
                  const direction = v.endsWith(':asc') ? 'asc' : 'desc';
                  return {
                    target: sorts.find(
                      (i) =>
                        v === `${i.target.kind}:${i.target.id}:${direction}`,
                    )!.target,
                    direction,
                  };
                }),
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
      <Button type="primary" disabled={!valid} onClick={() => onChange(value)}>
        Применить временные настройки
      </Button>
      <small>Изменения не сохраняются в дашборде.</small>
    </details>
  );
}
