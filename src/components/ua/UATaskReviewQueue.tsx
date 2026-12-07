import { Alert, Spin } from "antd";
import { Link } from "react-router-dom";
import { taskReviewsApi } from "../../api/taskReviews";
import { useTaskReviewPage } from "../../hooks/useTaskReviews";
import {
  taskSubmissionLink,
  type TaskReviewQueueItem,
} from "../../lib/taskReviews";
import { PulseTable, type PulseColumn } from "../common/PulseTable";
import { UATaskEmployeeFilter } from "./UATaskFilters";
import { UAReadRetry } from "./UAReadRetry";
import { reviewTime } from "./UATaskSubmissions";
import "./taskReviews.css";
export function UATaskReviewQueue({
  employee,
  onEmployee,
  onOpen,
}: {
  employee?: string;
  onEmployee: (id: string | undefined) => void;
  onOpen: (item: TaskReviewQueueItem, trigger: HTMLElement) => void;
}) {
  const page = useTaskReviewPage(
    "reviews:" + (employee ?? ""),
    (cursor, signal) => taskReviewsApi.queue(employee, cursor, signal),
    (row) => row.submission.submission_id,
  );
  const open = (row: TaskReviewQueueItem) => (
    <Link
      className="ua-review-open"
      to={taskSubmissionLink(row.task_id, row.submission.submission_id)}
      onClick={(event) => {
        if (
          event.button === 0 &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          !event.shiftKey
        ) {
          event.preventDefault();
          onOpen(row, event.currentTarget);
        }
      }}
    >
      Проверить
    </Link>
  );
  const attempt = (row: TaskReviewQueueItem) =>
    row.submission.attempt_number
      ? `Сдача № ${row.submission.attempt_number}`
      : "Номер попытки не известен";
  const result = (row: TaskReviewQueueItem) =>
    row.submission.completion?.note ?? "Заключение недоступно";
  const columns: PulseColumn<TaskReviewQueueItem>[] = [
    {
      key: "task",
      title: "Поручение",
      width: 300,
      render: (_, r) => (
        <>
          {r.title}
          <p>Поручение № {r.task_id}</p>
        </>
      ),
    },
    {
      key: "assignee",
      title: "Исполнитель при сдаче",
      width: 180,
      render: (_, r) => r.submission.assignee?.display_name ?? "Недоступен",
    },
    {
      key: "submitted",
      title: "Сдано · МСК",
      width: 180,
      render: (_, r) => reviewTime(r.submission.submitted_at),
    },
    {
      key: "attempt",
      title: "Попытка",
      width: 140,
      render: (_, r) => attempt(r),
    },
    {
      key: "result",
      title: "Результат при сдаче",
      width: 220,
      render: (_, r) => result(r),
    },
    { key: "open", title: "", width: 164, render: (_, r) => open(r) },
  ];
  return (
    <section
      className="ua-review-queue ua-stack"
      aria-label="Текущая очередь проверки"
    >
      <div className="ua-review-toolbar">
        <p>
          Сейчас
          {page.asOf ? ` · Очередь обновлена ${reviewTime(page.asOf)}` : ""}
        </p>
        <UAReadRetry
          scope="history"
          disabled={page.loading}
          onRetry={page.refresh}
        >
          Обновить очередь
        </UAReadRetry>
      </div>
      <div className="ua-review-employee">
        <label htmlFor="ua-board-employee">Сотрудник</label>
        <UATaskEmployeeFilter value={employee} onChange={onEmployee} />
      </div>
      {page.error && (
        <Alert
          type="warning"
          message={page.error.message}
          action={
            <UAReadRetry scope="history" onRetry={page.refresh}>
              Обновить с начала
            </UAReadRetry>
          }
        />
      )}
      {page.loading && !page.ready && (
        <div role="status">
          <Spin /> Загрузка очереди
        </div>
      )}
      <div className="ua-review-desktop ua-table">
        <PulseTable
          mode="static"
          rows={page.items}
          columns={columns}
          rowKey={(row) => row.submission.submission_id}
          pagination={false}
          ariaLabel="Ждут проверки"
          scroll={{ x: 1184 }}
          emptyText={page.ready ? "Нет сдач, ожидающих проверки" : ""}
        />
      </div>
      <div className="ua-review-mobile">
        {page.items.map((row) => (
          <article
            className="ua-review-card"
            key={row.submission.submission_id}
          >
            <h3>{row.title}</h3>
            <p>Поручение № {row.task_id}</p>
            <p>
              {row.submission.assignee?.display_name ??
                "Исполнитель недоступен"}
            </p>
            <p>
              {reviewTime(row.submission.submitted_at)} · {attempt(row)}
            </p>
            <p className="ua-plain">{result(row)}</p>
            {open(row)}
          </article>
        ))}
        {page.ready && !page.items.length && (
          <p>Нет сдач, ожидающих проверки</p>
        )}
      </div>
      {page.ready && (
        <p>
          Показано {page.items.length} сдач. Решение принимается в карточке
          после просмотра результата.
        </p>
      )}
      {page.next && (
        <UAReadRetry
          scope="history"
          disabled={page.loading}
          onRetry={page.more}
        >
          Загрузить ещё сдачи
        </UAReadRetry>
      )}
    </section>
  );
}
