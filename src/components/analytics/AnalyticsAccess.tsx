import { useEffect, useRef, type ReactNode } from 'react';
import { Alert, Button, Result, Spin } from 'antd';
import {
  useAnalyticsCapabilities,
  useAnalyticsCatalog,
} from '@/hooks/useAnalyticsBoards';
import { useAuth } from '@/auth/AuthProvider';
import type { Capabilities, Catalog } from '@/api/analyticsBoardTypes';
export function AnalyticsAccess({
  children,
  edit = false,
  create = false,
}: {
  children: (cap: Capabilities, catalog: Catalog) => ReactNode;
  edit?: boolean;
  create?: boolean;
}) {
  const auth = useAuth();
  const cap = useAnalyticsCapabilities();
  const catalog = useAnalyticsCatalog();
  if (
    auth.privateBlocked ||
    !auth.principal ||
    (!auth.canOperate && auth.mode !== 'legacy')
  )
    return <Result status="403" title="Конструктор недоступен для этой роли" />;
  if (cap.isPending && cap.fetchStatus === 'idle')
    return <Unavailable onRetry={() => void cap.refetch()} />;
  if (cap.isPending || (cap.isFetching && !cap.data))
    return (
      <Spin tip="Проверка доступа…">
        <div className="ana-loading" />
      </Spin>
    );
  if (cap.error)
    return (
      <Alert
        type="error"
        message="Не удалось проверить доступ"
        action={<Button onClick={() => void cap.refetch()}>Повторить</Button>}
      />
    );
  if (
    !cap.data?.enabled ||
    !cap.data.can_read ||
    (edit && !cap.data.can_edit) ||
    (create && !cap.data.can_create)
  )
    return (
      <Result
        status="403"
        title="Конструктор недоступен"
        subTitle={cap.data?.disabled_reasons.join(' · ')}
      />
    );
  if (catalog.error)
    return (
      <Alert
        type="error"
        message="Не удалось загрузить каталог"
        action={
          <Button onClick={() => void catalog.refetch()}>
            Обновить каталог
          </Button>
        }
      />
    );
  if (!catalog.data)
    return (
      <Spin tip="Загрузка каталога…">
        <div className="ana-loading" />
      </Spin>
    );
  return (
    <div
      key={`${auth.privateEpoch}:${cap.data.namespace}:${cap.data.scope_revision}:${catalog.data.catalog_revision}`}
    >
      {children(cap.data, catalog.data)}
    </div>
  );
}

function Unavailable({ onRetry }: { onRetry: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <Result
      status="403"
      title={
        <h1 ref={title} tabIndex={-1}>
          Данные больше недоступны
        </h1>
      }
      subTitle="Приватный черновик и результаты очищены. Проверьте доступ заново."
      extra={<Button onClick={onRetry}>Проверить доступ</Button>}
    />
  );
}
