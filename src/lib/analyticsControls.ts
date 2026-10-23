import type {
  Catalog,
  DashboardDefinition,
  DatasetDescriptor,
  Filter,
  FieldDescriptor,
  Target,
  Runtime,
  WidgetDefinition,
} from '../api/analyticsBoardTypes.ts';
export const kindLabels = {
  table: 'Таблица',
  line: 'Линия по времени',
  category_bar: 'Категории',
  histogram: 'Гистограмма',
  kpi: 'Показатель',
};
export const profileLabels: Record<string, string> = {
  local_stored: 'Накопленные измерения Pulse',
  archive_overlay: 'Архивные часовые отсчёты',
};
export const opLabels: Record<string, string> = {
  eq: 'Равно',
  in: 'В списке',
  gt: 'Больше',
  gte: 'Не меньше',
  lt: 'Меньше',
  lte: 'Не больше',
  between: 'Между',
  prefix: 'Начинается с',
  is_null: 'Нет значения',
  is_not_null: 'Есть значение',
  range: 'Период',
};
export interface InteractionTarget {
  target: Target;
  label: string;
  field?: FieldDescriptor;
}
export function interactionTargets(
  widget: WidgetDefinition,
  dataset: DatasetDescriptor,
) {
  const fields = dataset.fields.filter((f) => !f.is_set);
  const raw = fields
    .filter((f) => f.filter_ops.length)
    .map((field) => ({
      target: { kind: 'field' as const, id: field.id },
      label: field.label,
      field,
    }));
  const metrics = widget.query.metrics.map((m) => ({
    target: { kind: 'metric' as const, id: m.id },
    label: m.id,
  }));
  const visible = new Set([
    ...widget.query.columns,
    ...widget.query.group_by.map((g) => g.field_id),
  ]);
  const sorts = ['table', 'category_bar'].includes(widget.kind)
    ? [
        ...fields
          .filter((f) => f.sortable && visible.has(f.id))
          .map((field) => ({
            target: { kind: 'field' as const, id: field.id },
            label: field.label,
            field,
          })),
        ...metrics,
      ]
    : [];
  return {
    filters: [...raw, ...metrics] as InteractionTarget[],
    sorts: sorts as InteractionTarget[],
  };
}
export function initialAnalyticsWidget(): WidgetDefinition {
  const columns = [
    'well.id',
    'well.number',
    'well.ngdu_name',
    'well.department_name',
    'well.active',
    'well.archived',
  ];
  return {
    id: crypto.randomUUID(),
    title: 'Скважины',
    kind: 'table',
    query: {
      dataset_id: 'wells',
      mode: 'rows',
      columns,
      group_by: [],
      metrics: [],
      where: [],
      having: [],
    },
    interactions: columns.map((id) => ({
      target: { kind: 'field', id },
      can_filter: false,
      can_sort: id === 'well.id',
    })),
    default_sort: [
      { target: { kind: 'field', id: 'well.id' }, direction: 'asc' },
    ],
  };
}
export function analyticsDefaultTimeRange(
  dataset: string,
): import('../api/analyticsBoardTypes.ts').TimeRange {
  return dataset === 'telemetry'
    ? { kind: 'latest_available_days', days: 7 }
    : { kind: 'relative_days', days: 30 };
}
export function analyticsFilterValid(
  filter: Filter,
  field?: FieldDescriptor,
  dataset = 'wells',
  maxDays = dataset === 'telemetry' ? 31 : 366,
) {
  if (field && !field.filter_ops.includes(filter.op)) return false;
  if (['is_null', 'is_not_null'].includes(filter.op)) return true;
  if (filter.op === 'range') {
    const r = filter.range;
    if (!r) return false;
    if (r.kind !== 'absolute')
      return (
        (r.kind !== 'latest_available_days' || dataset === 'telemetry') &&
        Number.isInteger(r.days) &&
        r.days >= 1 &&
        r.days <= maxDays
      );
    const date = field?.type === 'date';
    const calendarValid = (value: string) =>
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value;
    const valid = (value: string) =>
      date
        ? /^\d{4}-\d{2}-\d{2}$/.test(value) &&
          Number.isFinite(Date.parse(value)) &&
          new Date(value).toISOString().slice(0, 10) === value
        : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(
            value,
          ) && Number.isFinite(Date.parse(value));
    return (
      calendarValid(r.from.slice(0, 10)) &&
      calendarValid(r.to.slice(0, 10)) &&
      valid(r.from) &&
      valid(r.to) &&
      Date.parse(r.to) > Date.parse(r.from) &&
      Date.parse(r.to) - Date.parse(r.from) <= maxDays * 86400000
    );
  }
  return (
    !!filter.values?.length &&
    filter.values.every((v) => typeof v !== 'number' || Number.isFinite(v)) &&
    (filter.op === 'in'
      ? filter.values.length <= 100
      : filter.values.length === (filter.op === 'between' ? 2 : 1))
  );
}
export function analyticsSortSelection(
  values: string[],
  targets: { target: Target; label: string }[],
): import('../api/analyticsBoardTypes.ts').Sort[] {
  const selected = new Map<
    string,
    import('../api/analyticsBoardTypes.ts').Sort
  >();
  for (const value of values) {
    const direction = value.endsWith(':asc') ? 'asc' : 'desc';
    const item = targets.find(
      (t) => value === `${t.target.kind}:${t.target.id}:${direction}`,
    );
    if (item)
      selected.set(`${item.target.kind}:${item.target.id}`, {
        target: item.target,
        direction,
      });
  }
  return [...selected.values()].slice(-3);
}
export function analyticsRuntimeValid(
  widget: WidgetDefinition,
  runtime: Runtime,
  dataset?: DatasetDescriptor,
): boolean {
  const sorts = runtime.sorts;
  if (
    sorts &&
    (sorts.length > 3 ||
      new Set(sorts.map((s) => `${s.target.kind}:${s.target.id}`)).size !==
        sorts.length ||
      sorts.some(
        (s) =>
          !widget.interactions.some(
            (i) =>
              i.can_sort &&
              i.target.kind === s.target.kind &&
              i.target.id === s.target.id,
          ),
      ))
  )
    return false;
  return runtime.filters.every(
    (f) =>
      !f.filter ||
      analyticsFilterValid(
        f.filter,
        dataset?.fields.find((d) => d.id === f.target.id),
        dataset?.id ?? widget.query.dataset_id,
        dataset?.mandatory_constraints.max_days || undefined,
      ),
  );
}
export function validateAnalyticsWidget(
  w: WidgetDefinition,
  catalog: Catalog,
): string[] {
  const errors: string[] = [];
  const d = catalog.datasets.find((d) => d.id === w.query.dataset_id);
  if (!w.title.trim() || w.title.length > 120)
    errors.push('Название виджета: от 1 до 120 символов');
  if (!d || d.availability !== 'available')
    return [...errors, d?.reason || 'Набор данных недоступен'];
  const fields = new Map(
    d.fields.filter((f) => !f.is_set).map((f) => [f.id, f]),
  );
  const refs = [
    ...w.query.columns,
    ...w.query.group_by.map((g) => g.field_id),
    ...w.query.metrics.flatMap((m) => (m.field_id ? [m.field_id] : [])),
    ...(w.query.histogram ? [w.query.histogram.field_id] : []),
  ];
  if (refs.some((id) => !fields.has(id)))
    errors.push('Неизвестные или недоступные поля');
  if (w.kind === 'table' && w.query.mode === 'rows' && !w.query.columns.length)
    errors.push('Выберите столбцы');
  if (w.query.mode === 'aggregate' && !w.query.metrics.length)
    errors.push('Добавьте показатель');
  if (
    w.query.metrics.some(
      (m) =>
        m.op !== 'count_rows' &&
        !fields.get(m.field_id ?? '')?.allowed_aggregations.includes(m.op),
    )
  )
    errors.push('Недопустимый расчёт показателя');
  if (new Set(w.query.metrics.map((m) => m.id)).size !== w.query.metrics.length)
    errors.push('Имена показателей должны различаться');
  if (
    w.query.group_by.some(
      (g) =>
        !fields.get(g.field_id)?.groupable ||
        (g.bucket && !fields.get(g.field_id)?.buckets?.includes(g.bucket)),
    )
  )
    errors.push('Недопустимая группировка');
  if (
    w.kind === 'line' &&
    (w.query.group_by.length < 1 ||
      w.query.group_by.length > 2 ||
      !w.query.group_by[0].bucket ||
      fields.get(w.query.group_by[0].field_id)?.role !== 'time' ||
      (w.query.group_by[1] &&
        fields.get(w.query.group_by[1].field_id)?.role === 'time') ||
      w.query.metrics.length > 4)
  )
    errors.push('Линия: время, необязательная категория и 1–4 показателя');
  if (w.kind === 'category_bar' && w.query.group_by.length !== 1)
    errors.push('Категории: выберите одну группировку');
  if (
    w.kind === 'kpi' &&
    (w.query.group_by.length || w.query.metrics.length !== 1)
  )
    errors.push('Показатель: один расчёт без группировки');
  if (
    w.kind === 'histogram' &&
    (!w.query.histogram ||
      w.query.histogram.bin_count < catalog.limits.histogram_min ||
      w.query.histogram.bin_count > catalog.limits.histogram_max)
  )
    errors.push('Проверьте поле и число интервалов');
  if (['line', 'category_bar'].includes(w.kind)) {
    const units = new Set(
      w.query.metrics.map((m) =>
        m.op === 'count_rows' || m.op === 'count' || m.op === 'count_distinct'
          ? ''
          : (fields.get(m.field_id ?? '')?.unit ?? ''),
      ),
    );
    if (units.size > 1)
      errors.push('Показатели графика должны иметь совместимые единицы');
  }
  const allowed = interactionTargets(w, d);
  const validTargets = new Set(
    allowed.filters.map((t) => `${t.target.kind}:${t.target.id}`),
  );
  if (
    w.interactions.some(
      (i) => !validTargets.has(`${i.target.kind}:${i.target.id}`),
    )
  )
    errors.push('Неизвестное поле взаимодействия');
  if (
    w.default_sort.length > 3 ||
    w.default_sort.some(
      (s) =>
        !allowed.sorts.some(
          (t) => t.target.kind === s.target.kind && t.target.id === s.target.id,
        ),
    )
  )
    errors.push('Сортировка недоступна для этого поля/вида');
  const timeField = d.mandatory_constraints?.time_field;
  if (
    timeField &&
    !w.query.where.some(
      (p) => p.target.id === timeField && p.filter.op === 'range',
    )
  )
    errors.push('Укажите обязательный период набора');
  if (
    w.query.columns.length > 20 ||
    w.query.metrics.length > 4 ||
    w.query.group_by.length > 2
  )
    errors.push('Превышен лимит столбцов, показателей или группировок');
  const targetKey = (t: Target) => `${t.kind}:${t.id}`;
  for (const i of w.interactions) {
    if (
      i.can_sort &&
      !allowed.sorts.some((t) => targetKey(t.target) === targetKey(i.target))
    )
      errors.push('Сортировка недоступна для этого поля/вида');
    if (
      i.default_filter &&
      !analyticsFilterValid(
        i.default_filter,
        i.target.kind === 'field' ? fields.get(i.target.id) : undefined,
        d.id,
        d.mandatory_constraints?.max_days || undefined,
      )
    )
      errors.push('Проверьте начальный фильтр');
  }
  for (const p of [...w.query.where, ...w.query.having])
    if (
      !analyticsFilterValid(
        p.filter,
        p.target.kind === 'field' ? fields.get(p.target.id) : undefined,
        d.id,
        d.mandatory_constraints?.max_days || undefined,
      )
    )
      errors.push('Проверьте фиксированные условия');
  if (w.query.dataset_id === 'telemetry') {
    const well = w.query.where.filter(
      (p) => p.target.kind === 'field' && p.target.id === 'well.id',
    );
    const time = w.query.where.filter(
      (p) => p.target.kind === 'field' && p.target.id === 'telemetry.timestamp',
    );
    if (
      well.length !== 1 ||
      well[0].filter.op !== 'eq' ||
      well[0].filter.values?.length !== 1
    )
      errors.push('Выберите ровно одну скважину Pulse');
    if (
      time.length !== 1 ||
      time[0].filter.op !== 'range' ||
      !analyticsFilterValid(
        time[0].filter,
        fields.get('telemetry.timestamp'),
        'telemetry',
      )
    )
      errors.push('Укажите период до 31 суток');
    const channels = new Set(
      [
        ...refs,
        ...w.query.where.map((p) => p.target.id),
        ...w.interactions.map((i) => i.target.id),
      ].filter((id) => id.startsWith('channel:')),
    );
    if (channels.size < 1 || channels.size > 8)
      errors.push(
        'Выберите от 1 до 8 различных каналов, включая скрытые фильтры',
      );
    if (
      time.some(
        (p) =>
          p.filter.range &&
          (p.filter.range.kind === 'absolute'
            ? Date.parse(p.filter.range.to) - Date.parse(p.filter.range.from) >
              31 * 86400000
            : p.filter.range.days > 31),
      )
    )
      errors.push('Укажите период до 31 суток');
    if (!d.read_profiles.some((p) => p.id === w.query.read_profile))
      errors.push('Выберите профиль чтения');
  }
  return [...new Set(errors)];
}
export function clearAnalyticsRuntime(w: WidgetDefinition): Runtime {
  return {
    filters: w.interactions
      .filter((i) => i.can_filter)
      .map((i) => ({ target: i.target, filter: null })),
    ...(['table', 'category_bar'].includes(w.kind) ? { sorts: [] } : {}),
  };
}
export function validateAnalyticsDashboard(d: DashboardDefinition, c: Catalog) {
  return analyticsDashboardIssues(d, c).map((issue) => issue.message);
}
export interface AnalyticsIssue {
  target: string;
  message: string;
  widgetId?: string;
}
export function analyticsWidgetIssueTarget(message: string): string {
  if (message.startsWith('Название')) return 'ana-widget-title';
  if (message.includes('столбц')) return 'ana-widget-columns';
  if (
    message.includes('группиров') ||
    message.startsWith('Линия') ||
    message.startsWith('Категории')
  )
    return 'ana-widget-group';
  return 'ana-widget-query';
}
export function analyticsDashboardIssues(
  d: DashboardDefinition,
  c: Catalog,
): AnalyticsIssue[] {
  const issues: AnalyticsIssue[] = [];
  if (!d.title.trim() || d.title.length > 120)
    issues.push({
      target: 'ana-board-title',
      message: 'Название дашборда: от 1 до 120 символов',
    });
  try {
    if (!d.timezone) throw Error();
    new Intl.DateTimeFormat('ru', { timeZone: d.timezone });
  } catch {
    issues.push({
      target: 'ana-board-timezone',
      message: 'Укажите часовой пояс IANA',
    });
  }
  if (d.description.length > 1000)
    issues.push({
      target: 'ana-board-description',
      message: 'Описание: до 1000 символов',
    });
  if (d.widgets.length < 1 || d.widgets.length > 20)
    issues.push({
      target: 'ana-board-layout',
      message: 'Нужно от 1 до 20 виджетов',
    });
  for (const w of d.widgets)
    for (const message of validateAnalyticsWidget(w, c))
      issues.push({
        target: analyticsWidgetIssueTarget(message),
        message: `${w.title}: ${message}`,
        widgetId: w.id,
      });
  for (const [key, cols] of Object.entries({ lg: 12, md: 8, sm: 4 }) as [
    'lg' | 'md' | 'sm',
    number,
  ][]) {
    const items = d.layouts[key];
    const ids = new Set(d.widgets.map((w) => w.id));
    if (
      items.length !== ids.size ||
      new Set(items.map((i) => i.widget_id)).size !== ids.size ||
      items.some(
        (i) =>
          !ids.has(i.widget_id) ||
          ![i.x, i.y, i.w, i.h].every(Number.isInteger) ||
          i.x < 0 ||
          i.y < 0 ||
          i.w < 1 ||
          i.h < 1 ||
          i.x + i.w > cols,
      ) ||
      items.some((a, i) =>
        items.some(
          (b, j) =>
            j > i &&
            a.x < b.x + b.w &&
            a.x + a.w > b.x &&
            a.y < b.y + b.h &&
            a.y + a.h > b.y,
        ),
      )
    ) {
      issues.push({
        target: 'ana-board-layout',
        message: `Проверьте положение и размер виджетов (${key})`,
      });
      break;
    }
  }
  return issues;
}
