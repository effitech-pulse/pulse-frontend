import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { legacyAuth } from './auth-fixture.mjs';
import { loadDependency } from './load-dependency.mjs';

const parent = new URL('../src/pages/Dashboard.tsx', import.meta.url).pathname;
const emptySnapshot = { profile: 'research', wells: [], running: false };
const pending = { isLoading: true, isFetching: true };
const error = { isAxiosError: true, response: { status: 503, data: { code: 'report_unavailable', message: 'Сервис недоступен' } } };

function renderReport({ ml = { data: emptySnapshot, isSuccess: true }, wells = { data: [], isSuccess: true }, canReadRisks = true, privateBlocked = false, route = '/' } = {}) {
  const { Dashboard } = loadDependency('@/pages/Dashboard', parent, {
    '@/auth/AuthProvider': { useAuth: () => ({ ...legacyAuth(), can: key => key === 'wells.read' || (key === 'risks.read' && canReadRisks), canFull: () => false, privateBlocked }) },
    '@tanstack/react-query': { useQuery: () => ml },
    '@/hooks/useWells': { useWells: () => wells, useDepartments: () => ({ data: [] }) },
    '@/hooks/useMlRun': { useMlRun: () => ({ running: false, start: {} }) },
    '@/components/ml/ExplainBars': { ExplainBars: () => null },
  });
  const html = renderToStaticMarkup(React.createElement(MemoryRouter, { initialEntries: [route] }, React.createElement(Dashboard)));
  return html.split('<section class="pulse-attention">')[1].split('</section>')[0];
}

test('either pending request shows one report spinner, preserves copy and suppresses the empty result', () => {
  for (const input of [{ ml: pending }, { wells: pending }]) {
    const html = renderReport(input);
    assert.equal((html.match(/\bant-spin-spinning\b/g) ?? []).length, 1);
    assert.match(html, /Скопировать параметры выборки/);
    assert.doesNotMatch(html, /Оценок риска нет|Нет совпадений|Нет данных|anticon-spin/);
    assert.match(html, /disabled=""[^>]*aria-label="Обновить"|aria-label="Обновить"[^>]*disabled=""/);
  }
});

test('refresh keeps the existing report while failure and a successful empty result are distinct', () => {
  const html = renderReport({ ml: { data: emptySnapshot, isFetching: true, isSuccess: true } });
  assert.doesNotMatch(html, /\bant-spin-spinning\b/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /Оценок риска нет/);
  assert.match(renderReport(), /Оценок риска нет/);

  const failed = renderReport({ ml: { error } });
  assert.match(failed, /Сервис недоступен/);
  assert.match(failed, /Скопировать параметры выборки/);
  assert.doesNotMatch(failed, /Оценок риска нет/);
});

test('a restored filter only reports no matches after a successful response', () => {
  const query = { version: 1, filters: [{ field: 'well', op: 'contains', value: '7' }], sort: [] };
  const route = '/?' + new URLSearchParams({ 'table.overview-attention': JSON.stringify({ query }) });
  const loading = renderReport({ route, ml: pending });
  assert.match(loading, /aria-label="Фильтр: Скважина"[^>]*value="7"/);
  assert.doesNotMatch(loading, /Нет совпадений/);
  assert.doesNotMatch(renderReport({ route, ml: { error } }), /Нет совпадений/);
  assert.match(renderReport({ route }), /Нет совпадений/);
});

test('an enabled initial request paused by the network does not report an empty result', () => {
  const paused = { isPending: true, isLoading: false, isFetching: false, fetchStatus: 'paused' };
  for (const input of [{ ml: paused }, { wells: paused }]) {
    const html = renderReport(input);
    assert.match(html, /Скопировать параметры выборки/);
    assert.doesNotMatch(html, /Оценок риска нет|Нет совпадений/);
  }
});

test('fallback page spinner keeps the report closed when it cannot be retained', () => {
  for (const input of [{ canReadRisks: false }, { privateBlocked: true }]) {
    const html = renderReport({ wells: pending, ...input });
    assert.equal((html.match(/\bant-spin-spinning\b/g) ?? []).length, 1);
    assert.doesNotMatch(html, /Скопировать параметры выборки|Оценок риска нет/);
  }
  const forbidden = renderReport({ ml: { error: { response: { status: 403 } } } });
  assert.match(forbidden, /ant-alert-error/);
  assert.doesNotMatch(forbidden, /Скопировать параметры выборки|Оценок риска нет/);
});

test('overview gives the date filter a compact fixed column and the explanation the spare width', () => {
  const html = renderReport();
  const [heading, filters] = html.match(/<thead[^>]*>(.*?)<\/thead>/s)[1].match(/<tr[^>]*>.*?<\/tr>/gs);
  assert.match(heading, /aria-label="[^"]*Основание оценки[^"]*"/);
  assert.doesNotMatch(heading, /role="separator"[^>]*aria-label="[^"]*Период данных/);
  assert.match(filters, /Фильтр: Период данных/);
  const widths = [...html.match(/<colgroup>(.*?)<\/colgroup>/s)[1].matchAll(/<col\b[^>]*>/g)].map(match => match[0]);
  assert.equal(widths[4], '<col/>');
  assert.match(widths[5], /width:176px/);
});

test('overview shows the current registry number for a saved score without changing the Pulse link', () => {
  const original = { id: 1, well_number: 'СКВ-001', ngdu: 1, department: 1 };
  const current = { ...original, well_number: '1775' };
  const data = {
    profile: 'cohort', run_id: 7, snapshot_id: 'saved', coverage: { scored_count: 0, visible_count: 1 },
    outcomes: [{ app_well_id: 1, metadata: original, status: 'insufficient', reason_code: 'missing_channels' }],
  };
  const html = renderReport({ ml: { data, isSuccess: true }, wells: { data: [current], isSuccess: true } });
  assert.match(html, /href="\/wells\/1\?run_id=7">№ 1775/);
  assert.doesNotMatch(html, /СКВ-001/);
});
