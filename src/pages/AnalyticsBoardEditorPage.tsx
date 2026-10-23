import { useParams } from 'react-router-dom';
import { AnalyticsAccess } from '@/components/analytics/AnalyticsAccess';
import { BoardEditor } from '@/components/analytics/BoardEditor';
export function AnalyticsBoardEditorPage() {
  const { boardId } = useParams();
  return (
    <AnalyticsAccess edit={!!boardId} create={!boardId}>
      {(cap, catalog) => (
        <BoardEditor id={boardId} cap={cap} catalog={catalog} />
      )}
    </AnalyticsAccess>
  );
}
