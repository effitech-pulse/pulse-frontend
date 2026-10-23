import { useState } from 'react';
import { Alert, Button, Dropdown, Modal, Spin } from 'antd';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toApiError } from '@/api/client';
import type {
  BoardResponse,
  Capabilities,
  Catalog,
  Runtime,
  WidgetDefinition,
} from '@/api/analyticsBoardTypes';
import {
  useAnalyticsBoard,
  useAnalyticsBoardMutation,
  useAnalyticsCatalog,
  useAnalyticsWidgetQuery,
} from '@/hooks/useAnalyticsBoards';
import { AnalyticsAccess } from '@/components/analytics/AnalyticsAccess';
import {
  AnalyticsProblem,
  analyticsProblem,
} from '@/components/analytics/AnalyticsProblem';
import { BoardGrid } from '@/components/analytics/BoardGrid';
import { RuntimeControls } from '@/components/analytics/RuntimeControls';
import { WidgetResult } from '@/components/analytics/WidgetResult';
import '@/components/analytics/analytics.css';
export function AnalyticsBoardPage() {
  const { boardId = '' } = useParams();
  return (
    <AnalyticsAccess>
      {(cap, catalog) => <BoardView id={boardId} cap={cap} catalog={catalog} />}
    </AnalyticsAccess>
  );
}
function BoardView({
  id,
  cap,
  catalog,
}: {
  id: string;
  cap: Capabilities;
  catalog: Catalog;
}) {
  const [modal, modalContext] = Modal.useModal();
  const board = useAnalyticsBoard(id);
  const navigate = useNavigate();
  const catalogQuery = useAnalyticsCatalog();
  const [error, setError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const mutation = useAnalyticsBoardMutation((receipt) => {
    if (receipt.deleted) navigate('/analytics');
  });
  if (board.error && !board.state.board)
    return <AnalyticsProblem code={analyticsProblem(board.error)} />;
  const value = board.state.board;
  if (!value)
    return (
      <Spin>
        <div className="ana-loading" />
      </Spin>
    );
  const refresh = async () => {
    setRefreshing(true);
    setError(undefined);
    try {
      await board.refresh();
    } catch (e) {
      setError(analyticsProblem(e));
    } finally {
      setRefreshing(false);
    }
  };
  const remove = () =>
    modal.confirm({
      autoFocusButton: 'cancel',
      title: `Удалить «${value.definition.title}»?`,
      content: 'Дашборд будет удалён.',
      okText: 'Удалить',
      cancelText: 'Отмена',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await mutation.mutateAsync({
            kind: 'delete',
            id,
            expected_revision: value.revision,
          });
        } catch (e) {
          setError(analyticsProblem(e));
        }
      },
    });
  return (
    <section
      id="analytics-main"
      className="ana-page"
      aria-label="Аналитика Pulse"
    >
      {modalContext}
      <h1>{value.definition.title}</h1>
      <p>
        {cap.namespace === 'account'
          ? 'Личный дашборд'
          : 'Общее рабочее пространство'}{' '}
        · {value.definition.widgets.length} виджетов · просмотр
      </p>
      {value.definition.description ? (
        <p>{value.definition.description}</p>
      ) : null}
      <div className="ana-actions">
        <Link to="/analytics">
          <Button>Назад</Button>
        </Link>
        {cap.can_edit ? (
          <Link to={`/analytics/boards/${id}/edit`}>
            <Button>Редактировать</Button>
          </Link>
        ) : null}
        <Dropdown
          menu={{
            items: [
              ...(cap.can_create && cap.can_edit
                ? [
                    {
                      key: 'copy',
                      label: 'Копировать',
                      onClick: () =>
                        navigate(`/analytics/boards/${id}/edit`, {
                          state: { copy: true },
                        }),
                    },
                  ]
                : []),
              ...(cap.can_delete
                ? [
                    {
                      key: 'delete',
                      label: 'Удалить',
                      danger: true,
                      onClick: remove,
                    },
                  ]
                : []),
            ],
          }}
        >
          <Button>Меню дашборда</Button>
        </Dropdown>
        <Button
          type="primary"
          loading={refreshing}
          onClick={() => void refresh()}
        >
          Обновить
        </Button>
      </div>
      {board.state.problem || error ? (
        <AnalyticsProblem
          code={board.state.problem ?? error!}
          onRefresh={() => void refresh()}
          onReload={() =>
            modal.confirm({
              autoFocusButton: 'cancel',
              title: 'Загрузить сохранённую версию?',
              okText: 'Загрузить',
              cancelText: 'Отмена',
              onOk: async () => {
                try {
                  await board.reloadSaved();
                } catch (error) {
                  setError(analyticsProblem(error));
                }
              },
            })
          }
          onCatalog={() => void catalogQuery.refetch()}
        />
      ) : null}
      <div className="ana-callout">
        <strong>Данные на момент загрузки</strong>
        <p>
          {value.definition.timezone} · Фонд:{' '}
          {board.state.context?.cohort_run_id
            ? `сохранённый расчёт ${board.state.context.cohort_run_id} от ${board.state.context.cohort_as_of}`
            : 'расчёт фонда не закреплён'}
          . Реестр, отказы, проверки и телеметрия читаются отдельно; паспорт —
          текущий.
        </p>
      </div>
      <BoardGrid
        widgets={value.definition.widgets}
        layouts={value.definition.layouts}
        editable={false}
        renderWidget={(widget) => (
          <SavedWidget
            key={widget.id}
            widget={widget}
            response={board.data}
            catalog={catalog}
            runtime={board.state.runtime.get(widget.id) ?? { filters: [] }}
            setRuntime={(r) => board.setRuntime(widget.id, r)}
          />
        )}
      />
    </section>
  );
}
function SavedWidget({
  widget,
  response,
  catalog,
  runtime,
  setRuntime,
}: {
  widget: WidgetDefinition;
  response?: BoardResponse;
  catalog: Catalog;
  runtime: Runtime;
  setRuntime: (r: Runtime) => void;
}) {
  const [pagination, setPagination] = useState<{
    context?: string;
    cursor?: string;
  }>({});
  const context = response?.execution_context.token;
  const cursor = pagination.context === context ? pagination.cursor : undefined;
  const setCursor = (cursor: string | undefined) =>
    setPagination({ context, cursor });
  const query = useAnalyticsWidgetQuery(response, widget.id, runtime, {
    size: 50,
    cursor,
  });
  const dataset = catalog.datasets.find(
    (d) => d.id === widget.query.dataset_id,
  );
  return (
    <>
      {dataset ? (
        <RuntimeControls
          widget={widget}
          dataset={dataset}
          value={runtime}
          onChange={(r) => {
            setCursor(undefined);
            setRuntime(r);
          }}
        />
      ) : (
        <Alert type="warning" message="Набор отсутствует в каталоге" />
      )}
      <WidgetResult
        widget={widget}
        result={query.data}
        timezone={response?.board.definition.timezone}
        requestId={
          query.error ? toApiError(query.error).http_request_id : undefined
        }
        state={
          !response || query.isPending
            ? 'loading'
            : query.error
              ? 'error'
              : 'ready'
        }
        onRetry={() => void query.refetch()}
      />
      {widget.kind === 'table' && query.data?.next_cursor ? (
        <Button onClick={() => setCursor(query.data!.next_cursor!)}>
          Показать ещё
        </Button>
      ) : null}
      {cursor ? (
        <Button onClick={() => setCursor(undefined)}>Первая страница</Button>
      ) : null}
    </>
  );
}
