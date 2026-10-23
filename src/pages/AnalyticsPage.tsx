import { useState } from 'react';
import { Alert, Button, Empty, Spin, Table } from 'antd';
import { Link } from 'react-router-dom';
import {
  useAnalyticsBoards,
  useAnalyticsCapabilities,
  useAnalyticsCatalog,
} from '@/hooks/useAnalyticsBoards';
import { useAuth } from '@/auth/AuthProvider';
import '@/components/analytics/analytics.css';
export function AnalyticsPage() {
  const auth = useAuth();
  const cap = useAnalyticsCapabilities();
  const catalog = useAnalyticsCatalog();
  const [cursor, setCursor] = useState<string>();
  const boards = useAnalyticsBoards({ limit: 20, cursor });
  const allowed =
    cap.data?.enabled &&
    cap.data.can_read &&
    !auth.privateBlocked &&
    (auth.canOperate || auth.mode === 'legacy');
  return (
    <section
      id="analytics-main"
      className="ana-page"
      aria-label="Аналитика Pulse"
    >
      <h1>Аналитика</h1>
      <p>Личные дашборды · данные в пределах доступной выборки</p>
      <div className="ana-actions">
        {allowed && cap.data?.can_create ? (
          <Link to="/analytics/new">
            <Button type="primary">Создать дашборд</Button>
          </Link>
        ) : null}
        {auth.isAdmin ? (
          <Link to="/analytics/legacy">
            <Button>Metabase · отдельная область</Button>
          </Link>
        ) : null}
      </div>
      {cap.isPending &&
      cap.fetchStatus === 'idle' &&
      (auth.canOperate || auth.mode === 'legacy') ? (
        <Alert
          type="warning"
          message="Данные больше недоступны"
          action={
            <Button onClick={() => void cap.refetch()}>Проверить доступ</Button>
          }
        />
      ) : cap.isPending && (auth.canOperate || auth.mode === 'legacy') ? (
        <Spin>
          <div className="ana-loading" />
        </Spin>
      ) : cap.error ? (
        <Alert
          type="error"
          message="Не удалось проверить доступ"
          action={<Button onClick={() => void cap.refetch()}>Повторить</Button>}
        />
      ) : !allowed ? (
        <Alert
          type="info"
          message="Конструктор недоступен"
          description={
            cap.data?.disabled_reasons.join(' · ') ||
            'Нет разрешения для текущей роли'
          }
        />
      ) : catalog.error ? (
        <Alert
          type="error"
          message="Каталог недоступен"
          action={
            <Button onClick={() => void catalog.refetch()}>
              Обновить каталог
            </Button>
          }
        />
      ) : boards.error ? (
        <Alert
          type="error"
          message="Не удалось загрузить дашборды"
          action={
            <Button onClick={() => void boards.refetch()}>Повторить</Button>
          }
        />
      ) : !boards.data ? (
        <Spin>
          <div className="ana-loading" />
        </Spin>
      ) : !boards.data.items.length ? (
        <Empty description="Дашбордов пока нет" />
      ) : (
        <section className="ana-card">
          <Table
            rowKey="id"
            pagination={false}
            dataSource={boards.data.items}
            scroll={{ x: 500 }}
            columns={[
              {
                title: 'Название',
                dataIndex: 'title',
                render: (title: string, row) => (
                  <Link to={`/analytics/boards/${row.id}`}>{title}</Link>
                ),
              },
              { title: 'Виджеты', dataIndex: 'widget_count' },
              { title: 'Изменён', dataIndex: 'updated_at' },
            ]}
          />
        </section>
      )}
      {allowed && boards.data?.next_cursor ? (
        <Button onClick={() => setCursor(boards.data!.next_cursor!)}>
          Следующие дашборды
        </Button>
      ) : null}
      {cursor ? (
        <Button onClick={() => setCursor(undefined)}>Первая страница</Button>
      ) : null}
    </section>
  );
}
