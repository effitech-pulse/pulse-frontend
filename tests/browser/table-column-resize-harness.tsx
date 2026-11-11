import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {PulseTable, type PulseColumn} from '../../src/components/common/PulseTable';
import type {TableQuery, TableSchema} from '../../src/lib/tableQuery';
import {ThemeProvider} from '../../src/theme/ThemeProvider';
import '../../src/index.css';

const rows = Array.from({length: 12}, (_, index) => ({
  id: String(index + 1),
  name: `Скважина ${index + 1}`,
  details: `В расчёт включена длинная причина оценки скважины ${index + 1}`,
}));
type Row = typeof rows[number];
const schema: TableSchema<Row> = {
  fields: [
    {key: 'name', label: 'Скважина', kind: 'text', read: row => row.name},
    {key: 'details', label: 'Основание оценки', kind: 'text', read: row => row.details},
  ],
  defaultSort: [],
  rowId: row => row.id,
};
const params = new URLSearchParams(location.search);
const server = params.has('server');
const pinned = params.get('pinned');
const columns: PulseColumn<Row>[] = [
  {key: 'name', title: 'Скважина', dataIndex: 'name', width: 180, fixed: pinned === 'left' ? 'left' : undefined},
  {key: 'details', title: 'Основание оценки', dataIndex: 'details', width: 230, export: {key: 'details', read: row => row.details}},
];
if (pinned) columns.push({key: 'end', title: 'Последняя колонка', dataIndex: 'details',
  width: pinned === 'right' ? 250 : 400, fixed: pinned === 'right' ? 'right' : undefined});

function Fixture() {
  const [query, setQuery] = useState<TableQuery>({version: 1, filters: [], sort: []});
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const common = {schema, query, onQueryChange: setQuery, columns, scroll: {x: pinned ? 960 : 710, y: server ? 180 : undefined}};
  return <main style={{maxWidth: 1100, padding: 16}}>
    <output aria-label="Условия выборки">{JSON.stringify(query)}</output>
    <button type="button" onClick={() => setLoading(value => !value)}>Загрузка</button>
    <button type="button" onClick={() => setEmpty(value => !value)}>Пустая выборка</button>
    {server
      ? <PulseTable {...common} mode="server" loading={loading}
          page={{items: empty ? [] : rows.slice(page === 1 ? 0 : 6, page === 1 ? 6 : 12), next_cursor: page === 1 ? 'next' : null}}
          pagination={{canPrevious: page > 1, onPrevious: () => setPage(1), onNext: () => setPage(2)}} />
      : <PulseTable {...common} mode="local" rows={rows} pagination={{page, pageSize: 6, onPageChange: setPage}} />}
  </main>;
}

createRoot(document.getElementById('root')!).render(<ThemeProvider><Fixture /></ThemeProvider>);
