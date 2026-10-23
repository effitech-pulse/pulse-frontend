import test from 'node:test';
import assert from 'node:assert/strict';
const widgets = Array.from({ length: 9 }, (_, i) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
  kind: i === 0 ? 'kpi' : 'table',
}));
test('layoutsRoundTripAndKeyboardMatchDrag', async () => {
  const {
    normalizeAnalyticsLayouts,
    changeAnalyticsLayout,
    analyticsBreakpoint,
  } = await import('../src/lib/analyticsLayout.ts');
  const layout = normalizeAnalyticsLayouts(widgets, {
    lg: widgets.map((w) => ({ widget_id: w.id, x: 99, y: 0, w: 99, h: 1 })),
    md: [],
    sm: [],
  });
  assert.deepEqual(normalizeAnalyticsLayouts(widgets, layout), layout);
  for (const [key, cols] of Object.entries({ lg: 12, md: 8, sm: 4 })) {
    assert.equal(layout[key].length, 9);
    assert.equal(new Set(layout[key].map((i) => i.widget_id)).size, 9);
    for (const a of layout[key]) {
      assert(a.x >= 0 && a.x + a.w <= cols && a.y >= 0 && a.h >= 3);
      for (const b of layout[key])
        if (a !== b)
          assert(
            !(
              a.x < b.x + b.w &&
              a.x + a.w > b.x &&
              a.y < b.y + b.h &&
              a.y + a.h > b.y
            ),
          );
    }
  }
  const id = widgets[0].id;
  const keyboard = changeAnalyticsLayout(widgets, layout, 'md', id, {
    x: 2,
    y: 3,
    w: 4,
    h: 5,
  });
  const pointer = normalizeAnalyticsLayouts(widgets, {
    ...layout,
    md: layout.md.map((i) =>
      i.widget_id === id ? { ...i, x: 2, y: 3, w: 4, h: 5 } : i,
    ),
  });
  assert.deepEqual(keyboard, pointer);
  assert.equal(analyticsBreakpoint(1152), 'md');
  assert.equal(analyticsBreakpoint(896), 'sm');
  assert.deepEqual(
    normalizeAnalyticsLayouts(widgets, {
      ...layout,
      lg: [...layout.lg, { widget_id: 'ghost', x: 0, y: 0, w: 1, h: 1 }],
    }),
    layout,
  );
});
