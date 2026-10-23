import { useEffect, useRef, useState } from 'react';
import { Alert, Button, ConfigProvider, Input, Modal, Select } from 'antd';
import { useBlocker, useLocation, useNavigate } from 'react-router-dom';
import type {
  Capabilities,
  Catalog,
  DashboardDefinition,
  PreviewRequest,
  WidgetDefinition,
} from '@/api/analyticsBoardTypes';
import {
  useAnalyticsBoard,
  useAnalyticsBoardMutation,
  useAnalyticsCatalog,
  useAnalyticsOptions,
  useAnalyticsPreview,
} from '@/hooks/useAnalyticsBoards';
import { newAnalyticsDashboard } from '@/lib/analyticsDefinition';
import {
  analyticsDashboardIssues,
  initialAnalyticsWidget,
  validateAnalyticsDashboard,
  validateAnalyticsWidget,
} from '@/lib/analyticsControls';
import { normalizeAnalyticsLayouts } from '@/lib/analyticsLayout';
import { analyticsCanonical } from '@/lib/analyticsSubmission';
import { BoardGrid } from './BoardGrid';
import { WidgetEditor } from './WidgetEditor';
import { WidgetResult } from './WidgetResult';
import { AnalyticsProblem, analyticsProblem } from './AnalyticsProblem';
import './analytics.css';
export function BoardEditor({
  id = '',
  cap,
  catalog,
}: {
  id?: string;
  cap: Capabilities;
  catalog: Catalog;
}) {
  const [modal, modalContext] = Modal.useModal();
  const copyMode = useLocation().state?.copy === true;
  const board = useAnalyticsBoard(id);
  const catalogQuery = useAnalyticsCatalog();
  const navigate = useNavigate();
  const selected = board.state.selectedWidget;
  const setSelected = (widget: WidgetDefinition | undefined) => {
    if (!mutation.isPending) board.setSelectedWidget(widget);
  };
  const [preview, setPreview] = useState<PreviewRequest>();
  const [error, setError] = useState<string>();
  const [showErrors, setShowErrors] = useState(false);
  const [validationAttempt, setValidationAttempt] = useState(0);
  const errorSummary = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (validationAttempt) errorSummary.current?.focus();
  }, [validationAttempt]);
  const allowLeave = useRef(false);
  const operation = useRef('');
  const base = useRef<string>();
  const mutation = useAnalyticsBoardMutation();
  const draft = board.state.draft;
  useEffect(() => {
    if (draft) return;
    if (id) {
      if (board.state.board) {
        base.current = analyticsCanonical(board.state.board.definition);
        board.setDraft(
          copyMode
            ? {
                ...board.state.board.definition,
                title: `Копия ${board.state.board.definition.title}`.slice(
                  0,
                  120,
                ),
              }
            : board.state.board.definition,
        );
      }
    } else {
      const definition = newAnalyticsDashboard();
      definition.title = 'Новый дашборд';
      definition.widgets = [initialAnalyticsWidget()];
      definition.layouts = normalizeAnalyticsLayouts(
        definition.widgets,
        definition.layouts,
      );
      base.current = analyticsCanonical(definition);
      board.setDraft(definition);
    }
  }, [id, draft, board.state.board]);
  const selectedDirty =
    !!selected &&
    analyticsCanonical(selected) !==
      analyticsCanonical(draft?.widgets.find((w) => w.id === selected.id));
  const dirty =
    !!draft && (analyticsCanonical(draft) !== base.current || selectedDirty);
  const blocker = useBlocker(() => dirty && !allowLeave.current);
  useEffect(() => {
    if (blocker.state === 'blocked') {
      const dialog = modal.confirm({
        autoFocusButton: 'cancel',
        title: 'Уйти без сохранения?',
        content: 'Изменения черновика будут потеряны.',
        okText: 'Уйти без сохранения',
        cancelText: 'Остаться',
        okButtonProps: { danger: true },
        onOk: () => {
          allowLeave.current = true;
          blocker.proceed();
        },
        onCancel: () => blocker.reset(),
      });
      return () => dialog.destroy();
    }
  }, [blocker.state]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty && !allowLeave.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
  const previewQuery = useAnalyticsPreview(preview, id);
  if (board.error && !draft)
    return <AnalyticsProblem code={analyticsProblem(board.error)} />;
  if (!draft) return <p role="status">Загрузка дашборда…</p>;
  const errors = validateAnalyticsDashboard(draft, catalog);
  const issues = analyticsDashboardIssues(draft, catalog);
  const invalid = (target: string) =>
    showErrors && issues.some((i) => !i.widgetId && i.target === target);
  const problem = board.state.problem ?? error;
  const change = (next: DashboardDefinition) => {
    if (mutation.isPending) return;
    mutation.newOperation();
    operation.current = '';
    setError(undefined);
    board.setDraft({
      ...next,
      layouts: normalizeAnalyticsLayouts(next.widgets, next.layouts),
    });
  };
  const reload = () =>
    modal.confirm({
      autoFocusButton: 'cancel',
      title: 'Заменить черновик сохранённой версией?',
      okText: 'Загрузить',
      cancelText: 'Остаться',
      onOk: async () => {
        try {
          const saved = await board.reloadSaved();
          base.current = analyticsCanonical(saved.board.definition);
          setSelected(undefined);
          setPreview(undefined);
          setError(undefined);
        } catch (error) {
          setError(analyticsProblem(error));
        }
      },
    });
  async function save(copy = copyMode) {
    if (!draft || errors.length) {
      setShowErrors(true);
      setValidationAttempt((n) => n + 1);
      return;
    }
    if (board.state.problem === 'catalog_changed') board.acknowledgeCatalog();
    const kind = copy ? 'copy' : id ? 'update' : 'create';
    if (operation.current && operation.current !== kind)
      mutation.newOperation();
    operation.current = kind;
    const definition =
      copy && !copyMode
        ? { ...draft, title: `Копия ${draft.title}`.slice(0, 120) }
        : draft;
    try {
      const result = await mutation.mutateAsync(
        kind === 'update'
          ? {
              kind: 'update',
              id,
              expected_revision: board.state.board!.revision,
              definition,
            }
          : { kind: 'create', definition },
      );
      if (!result.current()) return;
      allowLeave.current = true;
      if (kind === 'update') await board.reloadSaved();
      if (!result.current() && kind !== 'update') return;
      navigate(`/analytics/boards/${result.receipt.board_id}`);
    } catch (error) {
      setError(analyticsProblem(error));
    }
  }
  return (
    <section
      id="analytics-main"
      className="ana-page"
      aria-label="Аналитика Pulse"
    >
      {modalContext}
      <ConfigProvider componentDisabled={mutation.isPending}>
        <fieldset
          className="ana-save-lock"
          disabled={mutation.isPending}
          aria-busy={mutation.isPending}
        >
          <h1>
            {selected
              ? 'Настройка виджета'
              : id
                ? draft.title
                : 'Новый дашборд'}
          </h1>
          <p>
            {selected
              ? 'Настройки применяются к черновику. Дашборд сохраняется отдельной кнопкой.'
              : `Редактирование · ${dirty ? 'есть несохранённые изменения' : 'черновик в памяти'}`}
          </p>
          {problem ? (
            <AnalyticsProblem
              code={problem}
              onRefresh={() =>
                void board.refresh().catch((e) => setError(analyticsProblem(e)))
              }
              onReload={reload}
              onCatalog={() => void catalogQuery.refetch()}
            />
          ) : null}
          {selected ? (
            <>
              <div className="ana-settings">
                <section className="ana-card">
                  <WidgetEditor
                    catalog={catalog}
                    value={selected}
                    onChange={(v) => {
                      setSelected(v);
                      setPreview(undefined);
                    }}
                    onPreview={(widget) =>
                      setPreview({
                        widget,
                        timezone: draft.timezone,
                        cohort_run: draft.cohort_run,
                      })
                    }
                  />
                  <div className="ana-actions">
                    <Button
                      onClick={() => {
                        const cancel = () => {
                          setSelected(undefined);
                          setPreview(undefined);
                        };
                        if (selectedDirty)
                          modal.confirm({
                            autoFocusButton: 'cancel',
                            title: 'Отменить настройки виджета?',
                            okText: 'Отменить настройки',
                            cancelText: 'Остаться',
                            onOk: cancel,
                          });
                        else cancel();
                      }}
                    >
                      Отмена
                    </Button>
                    <Button
                      type="primary"
                      disabled={
                        !!validateAnalyticsWidget(selected, catalog).length
                      }
                      onClick={() => {
                        change({
                          ...draft,
                          widgets: draft.widgets.map((w) =>
                            w.id === selected.id ? selected : w,
                          ),
                        });
                        setSelected(undefined);
                        setPreview(undefined);
                      }}
                    >
                      Применить
                    </Button>
                  </div>
                </section>
                <section className="ana-card ana-preview">
                  <h2>Предпросмотр</h2>
                  <p className="ana-small">
                    Результат черновика · не сохраняется
                  </p>
                  {previewQuery.error ? (
                    <AnalyticsProblem
                      code={analyticsProblem(previewQuery.error)}
                    />
                  ) : null}
                  <WidgetResult
                    widget={selected}
                    result={previewQuery.data}
                    timezone={draft.timezone}
                    state={
                      previewQuery.isFetching
                        ? 'loading'
                        : previewQuery.error
                          ? 'error'
                          : 'ready'
                    }
                    onRetry={() => void previewQuery.refetch()}
                  />
                </section>
              </div>
            </>
          ) : (
            <>
              <div className="ana-board-fields">
                <label>
                  Название
                  <Input
                    id="ana-board-title"
                    aria-invalid={invalid('ana-board-title')}
                    aria-describedby={
                      invalid('ana-board-title') ? 'ana-error-title' : undefined
                    }
                    value={draft.title}
                    maxLength={120}
                    onChange={(e) =>
                      change({ ...draft, title: e.target.value })
                    }
                  />
                  {invalid('ana-board-title') ? (
                    <span id="ana-error-title">
                      Название дашборда: от 1 до 120 символов
                    </span>
                  ) : null}
                </label>
                <label>
                  Часовой пояс
                  <Input
                    id="ana-board-timezone"
                    aria-invalid={invalid('ana-board-timezone')}
                    aria-describedby={
                      invalid('ana-board-timezone')
                        ? 'ana-error-timezone'
                        : undefined
                    }
                    value={draft.timezone}
                    onChange={(e) =>
                      change({ ...draft, timezone: e.target.value })
                    }
                  />
                  {invalid('ana-board-timezone') ? (
                    <span id="ana-error-timezone">
                      Укажите часовой пояс IANA
                    </span>
                  ) : null}
                </label>
                <label className="ana-description">
                  Описание (необязательно)
                  <Input.TextArea
                    id="ana-board-description"
                    aria-invalid={invalid('ana-board-description')}
                    aria-describedby={
                      invalid('ana-board-description')
                        ? 'ana-validation-summary'
                        : undefined
                    }
                    value={draft.description}
                    maxLength={1000}
                    autoSize={{ minRows: 2, maxRows: 4 }}
                    onChange={(e) =>
                      change({ ...draft, description: e.target.value })
                    }
                  />
                </label>
              </div>
              {draft.widgets.some(
                (w) => w.query.dataset_id === 'cohort_outcomes',
              ) ? (
                <RunSelector
                  value={draft.cohort_run}
                  onChange={(cohort_run) => change({ ...draft, cohort_run })}
                />
              ) : null}
              <div className="ana-actions">
                <Button onClick={() => navigate('/analytics')}>Отмена</Button>
                <Button
                  disabled={draft.widgets.length >= 20}
                  onClick={() => {
                    const widget = initialAnalyticsWidget();
                    change({ ...draft, widgets: [...draft.widgets, widget] });
                    setSelected(widget);
                  }}
                >
                  Добавить виджет
                </Button>
                <Button
                  type="primary"
                  aria-label="Сохранить"
                  aria-busy={mutation.isPending}
                  loading={mutation.isPending}
                  disabled={problem === 'catalog_changed' && errors.length > 0}
                  onClick={() => void save()}
                >
                  Сохранить
                </Button>
                {cap.can_create &&
                id &&
                (problem !== 'catalog_changed' || !errors.length) ? (
                  <Button
                    aria-label="Сохранить копию"
                    aria-busy={mutation.isPending}
                    loading={mutation.isPending}
                    onClick={() => void save(true)}
                  >
                    Сохранить копию
                  </Button>
                ) : null}
                {id ? (
                  <Button onClick={reload}>Загрузить сохранённую версию</Button>
                ) : null}
              </div>
              {showErrors && issues.length ? (
                <div
                  ref={errorSummary}
                  id="ana-validation-summary"
                  tabIndex={-1}
                  role="alert"
                  aria-label="Ошибки дашборда"
                >
                  <Alert
                    type="error"
                    message="Проверьте настройки"
                    description={
                      <ul>
                        {issues.map((issue, i) => (
                          <li key={i}>
                            <a
                              href={`#${issue.target}`}
                              onClick={(e) => {
                                e.preventDefault();
                                if (issue.widgetId)
                                  setSelected(
                                    structuredClone(
                                      draft.widgets.find(
                                        (w) => w.id === issue.widgetId,
                                      )!,
                                    ),
                                  );
                                requestAnimationFrame(() => {
                                  const element = document.getElementById(
                                    issue.target,
                                  );
                                  element?.focus();
                                  element?.scrollIntoView({ block: 'center' });
                                });
                              }}
                            >
                              {issue.message}
                            </a>
                          </li>
                        ))}
                      </ul>
                    }
                  />
                </div>
              ) : null}
              {!id ? (
                <div className="ana-callout">
                  <strong>Начальные настройки</strong>
                  <p>
                    Один виджет: таблица скважин. ID Pulse, номер, НГДУ, цех,
                    активность и архив. Начальный порядок — ID Pulse по
                    возрастанию. Строки не исключены.
                  </p>
                </div>
              ) : null}
              <div
                id="ana-board-layout"
                tabIndex={-1}
                aria-invalid={invalid('ana-board-layout')}
                aria-describedby={
                  invalid('ana-board-layout')
                    ? 'ana-validation-summary'
                    : undefined
                }
              >
                <BoardGrid
                  widgets={draft.widgets}
                  layouts={draft.layouts}
                  editable={!mutation.isPending}
                  onLayoutChange={(layouts) => change({ ...draft, layouts })}
                  onConfigure={(wid) =>
                    setSelected(
                      structuredClone(draft.widgets.find((w) => w.id === wid)!),
                    )
                  }
                  onRemove={(wid) =>
                    change({
                      ...draft,
                      widgets: draft.widgets.filter((w) => w.id !== wid),
                    })
                  }
                  renderWidget={(widget) => (
                    <EditorWidget
                      widget={widget}
                      definition={draft}
                      id={id}
                      catalog={catalog}
                      problem={board.state.problem}
                    />
                  )}
                />
              </div>
            </>
          )}
        </fieldset>
      </ConfigProvider>
    </section>
  );
}
function EditorWidget({
  widget,
  definition,
  id,
  catalog,
  problem,
}: {
  widget: WidgetDefinition;
  definition: DashboardDefinition;
  id: string;
  catalog: Catalog;
  problem?: string;
}) {
  const valid = !validateAnalyticsWidget(widget, catalog).length;
  const result = useAnalyticsPreview(
    valid && !problem
      ? {
          widget,
          timezone: definition.timezone,
          cohort_run: definition.cohort_run,
        }
      : undefined,
    id,
  );
  if (problem)
    return (
      <p>
        Черновик сохранён. Повторный предпросмотр доступен через «Настроить».
      </p>
    );
  if (!valid) return <p>Завершите настройки виджета для предпросмотра.</p>;
  return (
    <WidgetResult
      widget={widget}
      result={result.data}
      timezone={definition.timezone}
      state={result.isPending ? 'loading' : result.error ? 'error' : 'ready'}
      onRetry={() => void result.refetch()}
    />
  );
}
function RunSelector({
  value,
  onChange,
}: {
  value: DashboardDefinition['cohort_run'];
  onChange: (v: DashboardDefinition['cohort_run']) => void;
}) {
  const [cursor, setCursor] = useState<string>();
  const runs = useAnalyticsOptions({ kind: 'cohort_run', limit: 20, cursor });
  const selected = useAnalyticsOptions(
    value.kind === 'selected'
      ? { kind: 'cohort_run', values: [value.run_id] }
      : undefined,
  );
  const options = new Map(
    [...(selected.data?.items ?? []), ...(runs.data?.items ?? [])].map((o) => [
      o.value,
      o,
    ]),
  );
  return (
    <label>
      Сохранённый расчёт фонда
      <Select
        value={value.kind === 'latest' ? 'latest' : value.run_id}
        options={[
          { value: 'latest', label: 'Последний доступный расчёт' },
          ...[...options.values()],
        ]}
        loading={runs.isFetching}
        onChange={(id) =>
          onChange(
            id === 'latest'
              ? { kind: 'latest' }
              : { kind: 'selected', run_id: id },
          )
        }
      />
      {runs.error || selected.error ? (
        <span role="alert">Не удалось проверить выбранный расчёт</span>
      ) : null}
      {runs.data?.next_cursor ? (
        <Button onClick={() => setCursor(runs.data!.next_cursor!)}>
          Следующие расчёты
        </Button>
      ) : null}
    </label>
  );
}
