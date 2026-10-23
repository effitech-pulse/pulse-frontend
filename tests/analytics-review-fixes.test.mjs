import test from 'node:test';
import assert from 'node:assert/strict';
import { analyticsChartData } from '../src/lib/analyticsRendering.ts';
import {
  analyticsFilterValid,
  validateAnalyticsWidget,
} from '../src/lib/analyticsControls.ts';
const field = (id, type = 'string') => ({
  id,
  label: id,
  type,
  role: type === 'timestamp' ? 'time' : 'dimension',
  unit: '',
  nullable: true,
  groupable: true,
  sortable: true,
  buckets: type === 'timestamp' ? ['hour', 'day'] : [],
  filter_ops: type === 'timestamp' || type === 'date' ? ['range'] : ['eq'],
  allowed_aggregations: ['count'],
  is_set: false,
});
const time = field('t', 'timestamp'),
  category = field('g');
const widget = {
  id: 'w',
  title: 'Series',
  kind: 'line',
  query: {
    dataset_id: 'incidents',
    mode: 'aggregate',
    columns: [],
    group_by: [{ field_id: 't', bucket: 'hour' }, { field_id: 'g' }],
    metrics: [{ id: 'n', op: 'count_rows' }],
    where: [],
    having: [],
  },
  interactions: [],
  default_sort: [],
};
test('F2 categories and metrics keep independent ordered line segments', () => {
  const rows = [
    ['2026-10-23T01:00Z', 'B', 200],
    ['2026-10-23T00:00Z', 'A', 0],
    ['2026-10-23T00:00Z', 'B', 100],
    ['2026-10-23T02:00Z', 'A', null],
    ['2026-10-23T04:00Z', 'A', 40],
  ];
  const points = analyticsChartData(widget, {
    columns: [time, category, { id: 'n', label: 'Count' }],
    rows,
  });
  assert.equal(new Set(points.map((p) => p.series)).size, 2);
  const a = points.filter((p) => p.series.includes('A'));
  assert.deepEqual(
    a.map((p) => p.y),
    [0, null, 40],
  );
  assert.notEqual(a[0].segment, a[2].segment);
  const b = points.filter((p) => p.series.includes('B'));
  assert.deepEqual(
    b.map((p) => p.y),
    [100, 200],
  );
  assert.equal(b[0].segment, b[1].segment);
  const catalog = {
    datasets: [
      {
        id: 'incidents',
        availability: 'available',
        fields: [time, category],
        mandatory_constraints: {},
      },
    ],
    limits: {},
  };
  assert.deepEqual(validateAnalyticsWidget(widget, catalog), []);
});
test('F7 formats timestamps in dashboard zone and DATE as calendar date', async () => {
  const { formatAnalyticsTime } = await import(
    '../src/lib/analyticsRendering.ts'
  );
  assert.match(
    formatAnalyticsTime(
      '2026-10-15T21:00:00Z',
      'Europe/Moscow',
      'day',
      'timestamp',
    ),
    /16/,
  );
  assert.match(
    formatAnalyticsTime(
      '2026-10-15T21:00:00Z',
      'Europe/Moscow',
      'hour',
      'timestamp',
    ),
    /00:00/,
  );
  assert.match(
    formatAnalyticsTime('2026-10-16', 'America/Los_Angeles', 'day', 'date'),
    /16/,
  );
});
test('F9 time ranges follow DATE/RFC3339/dataset/integer max days', () => {
  const range = (r) => ({ op: 'range', range: r });
  const date = field('incident.failure_date', 'date');
  assert(
    analyticsFilterValid(
      range({ kind: 'absolute', from: '2026-10-01', to: '2026-10-02' }),
      date,
      'incidents',
    ),
  );
  assert(
    !analyticsFilterValid(
      range({
        kind: 'absolute',
        from: '2026-10-01T00:00:00Z',
        to: '2026-10-02T00:00:00Z',
      }),
      date,
      'incidents',
    ),
  );
  assert(
    !analyticsFilterValid(
      range({ kind: 'absolute', from: '2026-02-30', to: '2026-03-03' }),
      date,
      'incidents',
    ),
  );
  assert(
    !analyticsFilterValid(
      range({ kind: 'absolute', from: '2026-10-01', to: '2026-10-02' }),
      time,
      'telemetry',
    ),
  );
  for (const dataset of ['incidents', 'manual_checks'])
    assert(
      !analyticsFilterValid(
        range({ kind: 'latest_available_days', days: 7 }),
        time,
        dataset,
      ),
    );
  for (const days of [0, 1.5, 32])
    assert(
      !analyticsFilterValid(
        range({ kind: 'relative_days', days }),
        time,
        'telemetry',
      ),
    );
  assert(
    analyticsFilterValid(
      range({ kind: 'relative_days', days: 30 }),
      time,
      'manual_checks',
    ),
  );
});
test('F8 sort editor replaces direction per target, respects locked defaults and max3', async () => {
  const { analyticsSortSelection, analyticsRuntimeValid } = await import(
    '../src/lib/analyticsControls.ts'
  );
  const targets = Array.from({ length: 4 }, (_, i) => ({
    target: { kind: 'field', id: 'f' + i },
    label: 'f' + i,
  }));
  assert.deepEqual(
    analyticsSortSelection(['field:f0:asc', 'field:f0:desc'], targets),
    [{ target: targets[0].target, direction: 'desc' }],
  );
  const w = {
    ...widget,
    kind: 'table',
    interactions: targets.slice(0, 3).map((t) => ({ ...t, can_sort: true })),
    default_sort: [{ target: targets[3].target, direction: 'asc' }],
  };
  assert(
    !analyticsRuntimeValid(w, {
      filters: [],
      sorts: targets.map((t) => ({ ...t, direction: 'asc' })),
    }),
  );
  assert(
    !analyticsRuntimeValid(w, {
      filters: [],
      sorts: [
        { target: targets[0].target, direction: 'asc' },
        { target: targets[0].target, direction: 'desc' },
      ],
    }),
  );
});
test('F5 selected unapplied widget draft survives catalog409, clears on private denial', async () => {
  const { AnalyticsMemory } = await import('../src/lib/analyticsDefinition.ts');
  const m = new AnalyticsMemory();
  m.setSelectedWidget({ ...widget, title: 'Selected unsaved' });
  m.handleError(409, 'catalog_changed');
  assert.equal(m.snapshot.selectedWidget.title, 'Selected unsaved');
  m.handleError(403, 'scope_changed');
  assert.equal(m.snapshot.selectedWidget, undefined);
});
test('F12 event default is30 days; telemetry7 latest available', async () => {
  const { analyticsDefaultTimeRange } = await import(
    '../src/lib/analyticsControls.ts'
  );
  for (const d of ['incidents', 'manual_checks'])
    assert.deepEqual(analyticsDefaultTimeRange(d), {
      kind: 'relative_days',
      days: 30,
    });
  assert.deepEqual(analyticsDefaultTimeRange('telemetry'), {
    kind: 'latest_available_days',
    days: 7,
  });
});
