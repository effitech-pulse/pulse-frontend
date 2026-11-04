import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { OperatingController } from '../lib/operatingController';
import { applyOperatingCommand, exportOperatingReport, queryOperatingReport, queryOperatingTimeline, readOperatingCapabilities, readOperatingHistory } from '../api/operatingReports';
import type { OperatingInterval, OperatingQuery, OperatingTimelineRequest } from '../api/operatingReports';
import { reportContinuation, reportExport } from '../lib/operatingReports';
import { downloadTableBlob } from '../lib/tableExport';
export function useOperatingReports(initialQuery: OperatingQuery = { mode: 'current', timezone: 'Europe/Moscow' }) {
    const auth = useAuth();
    const owner = useMemo(() => { const ticket = auth.capturePrivate(); return new OperatingController(ticket.current, () => { void auth.refreshSession(); }); }, [auth.privateEpoch]);
    const state = useSyncExternalStore(owner.subscribe, owner.snapshot, owner.snapshot);
    useEffect(() => () => owner.reset(), [owner]);
    useEffect(() => { if (auth.privateBlocked)
        owner.reset(); }, [owner, auth.privateBlocked]);
    const initialize = async () => {
        owner.set({capabilities:null});
        await owner.run('Загружаем возможности…', readOperatingCapabilities, capabilities => owner.set({capabilities}));
        if(owner.state.capabilities?.enabled && owner.state.capabilities.can_read && !owner.state.denied)
            await owner.run('Загружаем эксплуатацию…', signal => queryOperatingReport(initialQuery,signal), report => owner.set({report}));
    };
    useEffect(() => { if (!auth.privateBlocked && auth.can('operating_reports.read'))
        void initialize(); }, [owner]);
    return { owner, state, initialize,
        report: (query: OperatingQuery) => { owner.set({ report: null, timeline: null, selected: null, history: null, blob: null }); return owner.run('Формируем отчёт…', s => queryOperatingReport({ ...query, page_size: 50 }, s), report => owner.set({ report })); },
        page: (cursor?: string) => { const report = state.report; if (!report)
            return Promise.resolve(); return owner.run('Загружаем страницу…', s => queryOperatingReport(cursor ? reportContinuation(report, cursor) : { ...reportExport(report), page_size: 50 }, s), report => owner.set({ report })); },
        timeline: (well: string, input: OperatingTimelineRequest, append = false) => owner.run('Загружаем интервалы…', s => queryOperatingTimeline(well, input, s), timeline => owner.set({ timeline: append && state.timeline ? { ...timeline, items: [...state.timeline.items, ...timeline.items] } : timeline, ...(append ? {} : { selected: null, history: null }) })),
        history: (well: string, interval: OperatingInterval, cursor?: string) => { if (!cursor)
            owner.set({ selected: interval, history: null }); return owner.run('Загружаем историю…', s => readOperatingHistory(well, interval.id, cursor, s), history => owner.set({ history: cursor && state.history ? { ...history, items: [...state.history.items, ...history.items] } : history })); },
        save: () => { const well = state.draft?.well_id ?? state.receipt?.well_id; if (!well)
            return Promise.resolve(); return owner.command((command, signal) => applyOperatingCommand(well, command, signal)); },
        export: () => { const report = state.report; if (!report)
            return Promise.resolve(); return owner.run('Готовим Excel…', s => exportOperatingReport(reportExport(report), s), blob => { owner.set({ blob }); downloadTableBlob(blob, 'operating-report.xlsx'); owner.set({ blob: null }); }); }
    };
}
