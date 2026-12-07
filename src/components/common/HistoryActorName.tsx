import { useQuery } from '@tanstack/react-query';
import { peopleApi } from '@/api/people';
import { useAuth } from '@/auth/AuthProvider';
import { routeAccess } from '@/auth/authorization';
import { validPulseId } from '@/lib/fileJobs';
import { guardTablePage } from '@/lib/tableTransport';

export function HistoryActorName({ accountId, name }: { accountId?: string; name: string }) {
  // Older events may have stored a login in the name field. Keep ordinary captured names.
  const legacyLogin = /^[a-z0-9][a-z0-9._@-]{2,79}$/.test(name) && /[0-9._@-]/.test(name);
  if (!legacyLogin || typeof accountId !== 'string' || !validPulseId(accountId)) return <>{name}</>;
  return <LegacyHistoryActorName id={accountId} name={name}/>;
}

function LegacyHistoryActorName({ id, name }: { id: string; name: string }) {
  const auth = useAuth();
  const allowed = !auth.privateBlocked && routeAccess(auth.principal, '/users');
  const profile = useQuery({
    queryKey: ['people', 'profile', auth.privateEpoch, id],
    enabled: allowed,
    staleTime: 60_000,
    retry: false,
    queryFn: ({ signal }) => guardTablePage(auth.capturePrivate(), () => peopleApi.get(id, signal), signal),
  });

  const currentName = allowed && profile.isSuccess && profile.data.id === id ? profile.data.name.trim() : '';
  return <span title={`Имя в записи: ${name}`}>{currentName && currentName !== name ? currentName : 'Сотрудник'}</span>;
}
