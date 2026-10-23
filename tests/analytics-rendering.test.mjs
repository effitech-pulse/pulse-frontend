import test from 'node:test';
import assert from 'node:assert/strict';
test('renderingPreservesMissingAndPrebinnedHistogram', async () => {
  const { analyticsChartData, formatAnalyticsCell } = await import(
    '../src/lib/analyticsRendering.ts'
  );
  const result = {
    columns: [
      { id: 'bin_from', label: 'От' },
      { id: 'bin_to', label: 'До' },
      { id: 'count', label: 'Количество' },
    ],
    rows: [
      [0, 1, 0],
      [1, 2, 5],
    ],
    meta: {},
  };
  const bars = analyticsChartData(
    { kind: 'histogram', query: { metrics: [], columns: [], group_by: [] } },
    result,
  );
  assert.deepEqual(
    bars.map((r) => [r.x, r.y]),
    [
      ['0 – 1', 0],
      ['1 – 2', 5],
    ],
  );
  assert.equal(bars.length, 2);
  const line = analyticsChartData(
    {
      kind: 'line',
      query: {
        metrics: [{ id: 'v' }],
        group_by: [{ field_id: 't' }],
        columns: [],
      },
    },
    {
      columns: [
        { id: 't', label: 'Время' },
        { id: 'v', label: 'Гц' },
      ],
      rows: [
        ['a', 0],
        ['b', null],
        ['c', 3],
      ],
    },
  );
  assert.deepEqual(
    line.map((p) => p.y),
    [0, null, 3],
  );
  assert.equal(formatAnalyticsCell(0), '0');
  assert.equal(formatAnalyticsCell(false), 'Нет');
  assert.equal(formatAnalyticsCell(null), '—');
  assert.equal(formatAnalyticsCell(undefined), 'Нет канала');
});
test('widgetKindsExposeOnlyValidSortingAndFilters', async () => {
  const { interactionTargets } = await import(
    '../src/lib/analyticsControls.ts'
  );
  const dataset = {
    fields: [
      { id: 'well.id', label: 'ID', sortable: true, filter_ops: ['eq'] },
      { id: 'hidden', label: 'Скрытый', sortable: true, filter_ops: ['eq'] },
      { id: 'time', label: 'Время', sortable: true, filter_ops: ['range'] },
    ],
  };
  const w = {
    kind: 'table',
    query: { columns: ['well.id'], group_by: [], metrics: [] },
  };
  assert.deepEqual(
    interactionTargets(w, dataset).sorts.map((t) => t.target.id),
    ['well.id'],
  );
  assert.deepEqual(
    interactionTargets(w, dataset).filters.map((t) => t.target.id),
    ['well.id', 'hidden', 'time'],
  );
  for (const kind of ['line', 'histogram', 'kpi'])
    assert.deepEqual(interactionTargets({ ...w, kind }, dataset).sorts, []);
  const bar = interactionTargets(
    {
      kind: 'category_bar',
      query: {
        columns: [],
        group_by: [{ field_id: 'well.id' }],
        metrics: [{ id: 'n', op: 'count_rows' }],
      },
    },
    dataset,
  );
  assert.deepEqual(
    bar.sorts.map((t) => t.target),
    [
      { kind: 'field', id: 'well.id' },
      { kind: 'metric', id: 'n' },
    ],
  );
});
test('timeBoundsAndHiddenChannelsRemainValidAndChartResetOmitsSorts', async () => {
  const { validateAnalyticsWidget, clearAnalyticsRuntime } = await import(
    '../src/lib/analyticsControls.ts'
  );
  const field = (id, type = 'number') => ({
    id,
    label: id,
    type,
    is_set: false,
    filter_ops: type === 'timestamp' ? ['range'] : ['eq'],
    role: type === 'timestamp' ? 'time' : 'measure',
    groupable: type === 'timestamp',
    buckets: ['hour', 'day'],
    allowed_aggregations: ['avg'],
    sortable: true,
  });
  const catalog = {
    limits: { histogram_min: 2, histogram_max: 100 },
    datasets: [
      {
        id: 'telemetry',
        availability: 'available',
        fields: [
          field('telemetry.timestamp', 'timestamp'),
          field('well.id', 'id'),
          ...Array.from({ length: 9 }, (_, i) => field(`channel:${i}`)),
        ],
        read_profiles: [{ id: 'local_stored', input_resolution: 'hour' }],
        mandatory_constraints: {
          time_field: 'telemetry.timestamp',
          max_days: 31,
        },
      },
    ],
  };
  const w = {
    id: 'id',
    title: 'T',
    kind: 'line',
    query: {
      dataset_id: 'telemetry',
      read_profile: 'local_stored',
      mode: 'aggregate',
      columns: [],
      metrics: [{ id: 'm', op: 'avg', field_id: 'channel:0' }],
      group_by: [{ field_id: 'telemetry.timestamp', bucket: 'hour' }],
      where: [
        {
          target: { kind: 'field', id: 'well.id' },
          filter: { op: 'eq', values: ['9223372036854775807'] },
        },
        {
          target: { kind: 'field', id: 'telemetry.timestamp' },
          filter: { op: 'range', range: { kind: 'relative_days', days: 7 } },
        },
      ],
      having: [],
    },
    interactions: [],
    default_sort: [],
  };
  assert.deepEqual(validateAnalyticsWidget(w, catalog), []);
  const hidden = {
    ...w,
    interactions: Array.from({ length: 9 }, (_, i) => ({
      target: { kind: 'field', id: `channel:${i}` },
      can_filter: false,
      can_sort: false,
    })),
  };
  assert(
    validateAnalyticsWidget(hidden, catalog).some((s) => s.includes('канал')),
  );
  assert(!('sorts' in clearAnalyticsRuntime(w)));
  const broken = {
    ...w,
    default_sort: [{ target: { kind: 'metric', id: 'm' }, direction: 'asc' }],
  };
  assert(
    validateAnalyticsWidget(broken, catalog).some((s) =>
      s.includes('Сортировк'),
    ),
  );
  const noTime = {
    ...w,
    query: { ...w.query, where: w.query.where.slice(0, 1) },
  };
  assert(
    validateAnalyticsWidget(noTime, catalog).some((s) => s.includes('период')),
  );
});
test('unsafeIntegerMetricsKeepExactTableAndDoNotEnterNumericCharts', async () => {
  const { analyticsChartUnavailable, formatAnalyticsCell } = await import(
    '../src/lib/analyticsRendering.ts'
  );
  const w = {
    kind: 'category_bar',
    query: {
      metrics: [{ id: 'n' }],
      group_by: [{ field_id: 'g' }],
      columns: [],
    },
  };
  const r = {
    columns: [
      { id: 'g' },
      { id: 'n', type: 'integer', wire_encoding: 'decimal_string' },
    ],
    rows: [['A', '9007199254740993']],
  };
  assert.match(analyticsChartUnavailable(w, r), /точн/);
  assert.equal(formatAnalyticsCell(r.rows[0][1]), '9007199254740993');
  assert.equal(
    analyticsChartUnavailable(w, {
      ...r,
      columns: [
        { id: 'g' },
        { id: 'n', type: 'number', wire_encoding: 'json_scalar' },
      ],
      rows: [['A', 0]],
    }),
    undefined,
  );
});
test('realWidgetRendererShowsExactValuesAccessibleTableAndDistinctStates', async () => {
  const { readFile } = await import('node:fs/promises');
  const ts = await import('typescript');
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  let code = ts.transpileModule(
    await readFile(
      new URL('../src/components/analytics/WidgetResult.tsx', import.meta.url),
      'utf8',
    ),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  for (const name of ['react/jsx-runtime', 'react', 'antd'])
    code = code
      .replaceAll(`from "${name}"`, `from "${import.meta.resolve(name)}"`)
      .replaceAll(`from '${name}'`, `from '${import.meta.resolve(name)}'`);
  for (const [alias, file] of [
    ['@/lib/analyticsRendering', '../src/lib/analyticsRendering.ts'],
    ['@/lib/analyticsControls', '../src/lib/analyticsControls.ts'],
  ])
    code = code
      .replaceAll(
        `from '${alias}'`,
        `from '${new URL(file, import.meta.url).href}'`,
      )
      .replaceAll(
        `from "${alias}"`,
        `from "${new URL(file, import.meta.url).href}"`,
      );
  const { WidgetResult } = await import(
    `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  );
  const w = {
    id: 'w',
    title: 'Таблица',
    kind: 'table',
    query: { dataset_id: 'wells', metrics: [], group_by: [], columns: [] },
  };
  const result = {
    columns: [
      { id: 'well.id', label: 'ID Pulse' },
      { id: 'v', label: 'Значение' },
      { id: 'b', label: 'Активна' },
      { id: 'n', label: 'Пропуск' },
    ],
    rows: [['9007199254740993', 0, false, null]],
    next_cursor: null,
    meta: {
      dataset_id: 'wells',
      generated_at: '2026-10-23T00:00:00Z',
      completeness: 'complete',
      channels: [],
    },
  };
  const render = (props) =>
    renderToStaticMarkup(
      React.createElement(WidgetResult, {
        widget: w,
        result,
        state: 'ready',
        ...props,
      }),
    );
  const html = render({});
  assert.match(html, /<table/);
  assert.match(html, /9007199254740993/);
  assert.match(html, />0<\/td>/);
  assert.match(html, />Нет<\/td>/);
  assert.match(html, />—<\/td>/);
  assert.match(
    render({ state: 'loading', result: undefined }),
    /Загрузка данных/,
  );
  assert.match(render({ state: 'insufficient' }), /Недостаточно данных/);
  assert.doesNotMatch(render({ state: 'incomplete' }), /<table/);
  assert.match(render({ result: { ...result, rows: [] } }), /Нет строк/);
  const unsafe = {
    ...result,
    columns: [
      { id: 'g', label: 'Группа' },
      { id: 'n', label: 'Сумма', wire_encoding: 'decimal_string' },
    ],
    rows: [['A', '9007199254740993']],
  };
  assert.match(
    render({
      widget: {
        ...w,
        kind: 'category_bar',
        query: {
          metrics: [{ id: 'n' }],
          group_by: [{ field_id: 'g' }],
          columns: [],
        },
      },
      result: unsafe,
    }),
    /может потерять точность/,
  );
});
test('lineBreaksAcrossMissingWholeBucketWithoutInventingSamples', async () => {
  const { analyticsChartData } = await import(
    '../src/lib/analyticsRendering.ts'
  );
  const w = {
    kind: 'line',
    query: {
      metrics: [{ id: 'v' }],
      group_by: [{ field_id: 't', bucket: 'hour' }],
      columns: [],
    },
  };
  const rows = [
    ['2026-10-23T00:00:00Z', 0],
    ['2026-10-23T01:00:00Z', 2],
    ['2026-10-23T03:00:00Z', 3],
  ];
  const points = analyticsChartData(w, {
    columns: [{ id: 't' }, { id: 'v', label: 'Значение' }],
    rows,
  });
  assert.equal(points.length, 3);
  assert.equal(points[0].segment, points[1].segment);
  assert.notEqual(points[1].segment, points[2].segment);
  assert.deepEqual(
    points.map((p) => p.y),
    [0, 2, 3],
  );
});
