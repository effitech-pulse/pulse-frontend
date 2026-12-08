import {useQuery} from '@tanstack/react-query';
import {deviationApi} from '@/api/deviations';
import {useAuth} from '@/auth/AuthProvider';

/** Все записи скважины: график и список читают один ответ. */
export function useObservations(wellId: string, visible: boolean) {
  const {can, privateEpoch} = useAuth();
  return useQuery({
    queryKey: ['telemetry-observations', wellId, privateEpoch],
    queryFn: ({signal}) => deviationApi.observations(wellId, '', signal),
    enabled: visible && can('telemetry.observations.read') && can('integrations.read'),
    retry: false,
  });
}
