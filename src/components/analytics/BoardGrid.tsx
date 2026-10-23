import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, InputNumber, Modal } from 'antd';
import GridLayout, { type Layout } from 'react-grid-layout';
import type { GridItem, WidgetDefinition } from '@/api/analyticsBoardTypes';
import {
  analyticsBreakpoint,
  analyticsColumns,
  changeAnalyticsLayout,
  normalizeAnalyticsLayouts,
  type AnalyticsLayouts,
} from '@/lib/analyticsLayout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import './analytics.css';
export function BoardGrid({
  widgets,
  layouts,
  editable,
  onLayoutChange,
  renderWidget,
  onConfigure,
  onRemove,
}: {
  widgets: WidgetDefinition[];
  layouts: AnalyticsLayouts;
  editable: boolean;
  onLayoutChange?: (layouts: AnalyticsLayouts) => void;
  renderWidget: (widget: WidgetDefinition) => ReactNode;
  onConfigure?: (id: string) => void;
  onRemove?: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [position, setPosition] = useState<GridItem>();
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const key = analyticsBreakpoint(width);
  const normalized = normalizeAnalyticsLayouts(widgets, layouts);
  const active = normalized[key];
  const ordered = [...widgets].sort((a, b) => {
    const x = active.find((i) => i.widget_id === a.id)!;
    const y = active.find((i) => i.widget_id === b.id)!;
    return x.y - y.y || x.x - y.x;
  });
  const commit = (layout: Layout[]) =>
    onLayoutChange?.(
      normalizeAnalyticsLayouts(widgets, {
        ...normalized,
        [key]: layout.map((i) => ({
          widget_id: i.i,
          x: i.x,
          y: i.y,
          w: i.w,
          h: i.h,
        })),
      }),
    );
  return (
    <div ref={ref} className="ana-grid">
      {width > 0 ? (
        <GridLayout
          width={width}
          cols={analyticsColumns[key]}
          rowHeight={32}
          margin={[16, 16]}
          containerPadding={[0, 0]}
          compactType={null}
          preventCollision={false}
          layout={active.map((i) => ({
            ...i,
            i: i.widget_id,
            minW:
              widgets.find((w) => w.id === i.widget_id)?.kind === 'kpi' ? 2 : 4,
            minH:
              widgets.find((w) => w.id === i.widget_id)?.kind === 'kpi' ? 3 : 6,
          }))}
          isDraggable={editable}
          isResizable={editable}
          draggableHandle=".ana-drag"
          onDragStop={commit}
          onResizeStop={commit}
        >
          {ordered.map((widget) => (
            <section
              key={widget.id}
              className="ana-widget"
              aria-labelledby={`ana-title-${widget.id}`}
            >
              <div className="ana-widget-heading">
                <h2 id={`ana-title-${widget.id}`}>{widget.title}</h2>
                {editable ? (
                  <span
                    className="ana-drag"
                    role="img"
                    aria-label={`Перетащить виджет ${widget.title}`}
                  >
                    ⠿
                  </span>
                ) : null}
              </div>
              {renderWidget(widget)}
              {editable ? (
                <div className="ana-actions ana-widget-actions">
                  <Button onClick={() => onConfigure?.(widget.id)}>
                    Настроить
                  </Button>
                  <Button
                    onClick={() => {
                      setSelected(widget.id);
                      setPosition({
                        ...active.find((i) => i.widget_id === widget.id)!,
                      });
                    }}
                  >
                    Положение и размер
                  </Button>
                  {widgets.length > 1 ? (
                    <Button danger onClick={() => onRemove?.(widget.id)}>
                      Удалить виджет
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </section>
          ))}
        </GridLayout>
      ) : null}
      <Modal
        title="Положение и размер"
        open={!!selected}
        onCancel={() => setSelected(undefined)}
        okText="Применить"
        cancelText="Отмена"
        onOk={() => {
          if (selected && position)
            onLayoutChange?.(
              changeAnalyticsLayout(
                widgets,
                normalized,
                key,
                selected,
                position,
              ),
            );
          setSelected(undefined);
        }}
      >
        <p>
          Сетка {analyticsColumns[key]} колонок · {key}. Пересечения устраняются
          так же, как после перетаскивания.
        </p>
        {position ? (
          <>
            <div className="ana-position">
              {(['x', 'y', 'w', 'h'] as const).map((k) => (
                <label key={k}>
                  {{ x: 'Колонка', y: 'Ряд', w: 'Ширина', h: 'Высота' }[k]}
                  <InputNumber
                    min={k === 'w' ? 2 : k === 'h' ? 3 : 0}
                    max={k === 'x' || k === 'w' ? analyticsColumns[key] : 10000}
                    value={position[k]}
                    onChange={(v) => setPosition({ ...position, [k]: v ?? 0 })}
                  />
                </label>
              ))}
            </div>
            <div className="ana-actions">
              {(
                [
                  ['Влево', 'x', -1],
                  ['Вправо', 'x', 1],
                  ['Выше', 'y', -1],
                  ['Ниже', 'y', 1],
                  ['Уже', 'w', -1],
                  ['Шире', 'w', 1],
                ] as const
              ).map(([label, k, delta]) => (
                <Button
                  key={label}
                  onClick={() =>
                    setPosition({
                      ...position,
                      [k]: Math.max(k === 'w' ? 2 : 0, position[k] + delta),
                    })
                  }
                >
                  {label}
                </Button>
              ))}
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
