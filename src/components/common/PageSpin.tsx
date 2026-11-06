import {useAuth} from '@/auth/AuthProvider';
import { Alert, Spin } from 'antd';
import type { ReactNode } from 'react';
import { toApiError } from '@/api/client';

interface PageSpinProps {
  loading: boolean;
  keepReport?: boolean;
  error?: unknown;
  children: ReactNode;
}

/** Wraps content with a loading spinner and a structured error alert. */
export function PageSpin({ loading, error, children, keepReport=false }: PageSpinProps) {
  const {privateBlocked}=useAuth();
  const status=(error as {response?:{status?:number};status?:number}|undefined)?.response?.status??(error as {status?:number}|undefined)?.status;
  const retain=keepReport&&!privateBlocked&&![401,403,404].includes(status??0);
  if (error) {
    const apiErr = toApiError(error);
    return <><Alert type="error" showIcon message={apiErr.code} description={<>
      <div>{apiErr.message}</div>
      {apiErr.http_request_id && <div className="pulse-error-reference">Код обращения: {apiErr.http_request_id}</div>}
    </>} />{retain?children:null}</>;
  }
  if (loading) {
    return (
      <><div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
        <Spin size="large" />
      </div>{retain?children:null}</>
    );
  }
  return <>{keepReport&&privateBlocked?null:children}</>;
}
