import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';

const source = new URL('../src/components/common/PulseTable.tsx', import.meta.url).pathname;
const {PulseTable} = loadDependency('@/components/common/PulseTable', source);
const rows = [{id: '1', name: 'Первая', summary: 'Состояние'}];
const columns = [
  {key: 'name', title: 'Скважина', dataIndex: 'name', width: 180},
  {key: 'summary', title: 'Состояние', dataIndex: 'summary', filterKey: 'state', sortKey: false},
  {key: 'coverage', title: 'Покрытие', filterKey: false, sortKey: false, render: () => '100%'},
  {key: 'actions', title: '', render: () => 'Открыть'},
  {key: 'membership', title: 'Членство', resizable: false, render: () => 'Добавить'},
];
const schema = {
  fields: [
    {key: 'name', label: 'Скважина', kind: 'text', read: row => row.name},
    {key: 'state', label: 'Состояние', kind: 'text', read: row => row.summary},
  ],
  rowId: row => row.id,
  defaultSort: [],
};
const base = {schema, columns, query: {version: 1, filters: [], sort: []}, onQueryChange: () => {}};
const header = props => renderToStaticMarkup(React.createElement(PulseTable, props)).match(/<thead[^>]*>(.*?)<\/thead>/s)[1];

for (const mode of ['local', 'server']) {
  test(`${mode}: a keyboard resize target belongs to each data heading, including a filter alias`, () => {
    const html = header(mode === 'local'
      ? {...base, mode, rows, pagination: false}
      : {...base, mode, page: {items: rows, next_cursor: null}, pagination: {canPrevious: false, onPrevious() {}, onNext() {}}});
    const [headings, filters] = html.match(/<tr[^>]*>.*?<\/tr>/gs);
    assert.equal((headings.match(/role="separator"/g) ?? []).length, 3);
    assert.match(headings, /role="separator"[^>]+aria-label="[^"]*Скважина[^"]*"/);
    assert.match(headings, /role="separator"[^>]+aria-label="[^"]*Состояние[^"]*"/);
    assert.match(headings, /role="separator"[^>]+aria-label="[^"]*Покрытие[^"]*"/);
    assert.equal((headings.match(/tabindex="0"/g) ?? []).length, 3);
    assert.doesNotMatch(filters, /role="separator"/);
  });
}

test('static tables keep their regular headers without resize controls', () => {
  assert.doesNotMatch(header({mode: 'static', rowKey: 'id', rows, columns}), /role="separator"/);
});
