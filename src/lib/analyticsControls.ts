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
export function analyticsFilterValid(filter: Filter, field?: FieldDescriptor) {
  if (field && !field.filter_ops.includes(filter.op)) return false;
  if (['is_null', 'is_not_null'].includes(filter.op)) return true;
  if (filter.op === 'range') {
    const r = filter.range;
    return (
      !!r &&
      (r.kind === 'absolute'
        ? Number.isFinite(Date.parse(r.from)) &&
          Date.parse(r.to) > Date.parse(r.from)
        : r.days >= 1 && r.days <= 366)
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
    (w.query.group_by.length !== 1 ||
      !w.query.group_by[0].bucket ||
      w.query.metrics.length > 4)
  )
    errors.push('Линия: одна временная группировка и 1–4 показателя');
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
      )
    )
      errors.push('Проверьте начальный фильтр');
  }
  for (const p of [...w.query.where, ...w.query.having])
    if (
      !analyticsFilterValid(
        p.filter,
        p.target.kind === 'field' ? fields.get(p.target.id) : undefined,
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
      !analyticsFilterValid(time[0].filter)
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
  let timezoneValid = true;
  try {
    new Intl.DateTimeFormat('ru', { timeZone: d.timezone });
  } catch {
    timezoneValid = false;
  }
  return [
    ...(!timezoneValid ? ['Укажите часовой пояс IANA'] : []),
    ...validateDashboardFields(d, c),
  ];
}
function validateDashboardFields(d: DashboardDefinition, c: Catalog) {
  return [
    ...(!d.title.trim() || d.title.length > 120
      ? ['Название дашборда: от 1 до 120 символов']
      : []),
    ...(d.description.length > 1000 ? ['Описание: до 1000 символов'] : []),
    ...(d.widgets.length < 1 || d.widgets.length > 20
      ? ['Нужно от 1 до 20 виджетов']
      : []),
    ...d.widgets.flatMap((w) => validateAnalyticsWidget(w, c)),
  ];
}
