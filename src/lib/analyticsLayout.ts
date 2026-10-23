import type {
  DashboardDefinition,
  GridItem,
  WidgetDefinition,
} from '../api/analyticsBoardTypes.ts';
export type AnalyticsLayouts = DashboardDefinition['layouts'];
export type AnalyticsBreakpoint = keyof AnalyticsLayouts;
export const analyticsColumns = { lg: 12, md: 8, sm: 4 } as const;
export const analyticsBreakpoint = (width: number): AnalyticsBreakpoint =>
  width >= 1200 ? 'lg' : width >= 900 ? 'md' : 'sm';
const integer = (n: number, fallback: number) =>
  Number.isFinite(n) ? Math.floor(n) : fallback;
const overlap = (a: GridItem, b: GridItem) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** Normalize each breakpoint independently; unknown/duplicate IDs never enter the grid. */
export function normalizeAnalyticsLayouts(
  widgets: Pick<WidgetDefinition, 'id' | 'kind'>[],
  layouts: Partial<AnalyticsLayouts>,
): AnalyticsLayouts {
  const output = {} as AnalyticsLayouts;
  for (const key of ['lg', 'md', 'sm'] as const) {
    const cols = analyticsColumns[key];
    const placed: GridItem[] = [];
    for (const widget of widgets) {
      const item = layouts[key]?.find((i) => i.widget_id === widget.id);
      const kpi = widget.kind === 'kpi';
      const w = Math.min(
        cols,
        Math.max(kpi ? 2 : 4, integer(item?.w ?? (kpi ? 3 : 6), 4)),
      );
      const h = Math.max(
        kpi ? 3 : 6,
        Math.min(40, integer(item?.h ?? (kpi ? 4 : 8), 8)),
      );
      const next = {
        widget_id: widget.id,
        x: Math.max(0, Math.min(cols - w, integer(item?.x ?? 0, 0))),
        y: Math.max(0, integer(item?.y ?? 0, 0)),
        w,
        h,
      };
      // Stable placement gives keyboard and pointer exactly the same collision policy.
      while (placed.some((p) => overlap(next, p)))
        next.y = Math.max(
          ...placed.filter((p) => overlap(next, p)).map((p) => p.y + p.h),
        );
      placed.push(next);
    }
    output[key] = placed;
  }
  return output;
}
export function changeAnalyticsLayout(
  widgets: Pick<WidgetDefinition, 'id' | 'kind'>[],
  layouts: AnalyticsLayouts,
  key: AnalyticsBreakpoint,
  id: string,
  patch: Partial<Omit<GridItem, 'widget_id'>>,
): AnalyticsLayouts {
  return normalizeAnalyticsLayouts(widgets, {
    ...layouts,
    [key]: layouts[key].map((i) =>
      i.widget_id === id ? { ...i, ...patch } : i,
    ),
  });
}
