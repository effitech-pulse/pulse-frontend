import { Alert, Button, Space } from 'antd';
import axios from 'axios';
export function analyticsProblem(error: unknown): string {
  return axios.isAxiosError(error)
    ? String(
        error.response?.data?.code ??
          (error.response?.status === 422
            ? 'invalid_definition'
            : 'network_error'),
      )
    : error instanceof Error
      ? error.message
      : 'network_error';
}
const labels: Record<string, string> = {
  revision_conflict:
    'Сохранённая версия изменилась. Ваш черновик сохранён в памяти.',
  context_expired: 'Время чтения истекло. Обновите данные.',
  catalog_changed:
    'Каталог изменился. Обновите каталог и проверьте несовместимые поля.',
  idempotency_conflict:
    'Конфликт идентификатора операции. Сначала обновите список: запись уже могла быть создана.',
  invalid_definition: 'Проверьте поля, условия и ограничения виджета.',
  incomplete_source: 'Источник неполный. Сузьте период или выборку.',
  limit_exceeded: 'Превышен лимит. Сузьте период или выборку.',
  source_unavailable: 'Источник недоступен. Повторите запрос явно.',
  analytics_forbidden: 'Операция недоступна.',
  new_operation_required: 'Изменённая операция требует отдельного сохранения.',
  network_error:
    'Не удалось получить ответ. Для неизменного запроса повтор использует тот же идентификатор. Итог создания неизвестен — сначала проверьте список.',
};
export function AnalyticsProblem({
  code,
  onRefresh,
  onReload,
  onCatalog,
}: {
  code: string;
  onRefresh?: () => void;
  onReload?: () => void;
  onCatalog?: () => void;
}) {
  return (
    <Alert
      type="warning"
      showIcon
      message={
        labels[code] ??
        'Операция не выполнена. Повторите запрос или проверьте доступ.'
      }
      description={
        <Space wrap>
          {code === 'context_expired' && onRefresh ? (
            <Button onClick={onRefresh}>Обновить данные</Button>
          ) : null}
          {code === 'revision_conflict' && onReload ? (
            <Button onClick={onReload}>Загрузить сохранённую версию</Button>
          ) : null}
          {code === 'catalog_changed' && onCatalog ? (
            <Button onClick={onCatalog}>Обновить каталог</Button>
          ) : null}
        </Space>
      }
    />
  );
}
