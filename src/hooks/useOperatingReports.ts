import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { OperatingController } from '../lib/operatingController';
import { applyOperatingCommand, exportOperatingReport, queryOperatingReport, queryOperatingTimeline, readOperatingCapabilities, readOperatingHistory } from '../api/operatingReports';
import type { OperatingInterval, OperatingQuery, OperatingTimelineRequest } from '../api/operatingReports';
import { operatingProblem, reportExport } from '../lib/operatingReports';
import { downloadTableBlob } from '../lib/tableExport';
export function useOperatingReports(query: OperatingQuery|null = { mode: 'current', timezone: 'Europe/Moscow' }, pageSize=50) {
    const auth = useAuth();
    const owner = useMemo(() => { const ticket = auth.capturePrivate(); return new OperatingController(ticket.current, () => { void auth.refreshSession(); }); }, [auth.privateEpoch]);
    const state = useSyncExternalStore(owner.subscribe, owner.snapshot, owner.snapshot);
    useEffect(() => () => owner.reset(), [owner]);
    useEffect(() => { if (auth.privateBlocked)
        owner.reset(); }, [owner, auth.privateBlocked]);
    const queryKey = JSON.stringify({query,pageSize}), latest = useRef(query), latestSize=useRef(pageSize);
    latestSize.current=pageSize;
    latest.current = query;
    const tracking = useMemo(()=>({applied:'',recovered:false,receiptID:''}),[owner]);
    const initialize = async () => {
        owner.set({capabilities:null});
        await owner.run('Загружаем…', readOperatingCapabilities, capabilities => owner.set({capabilities}));
    };
    useEffect(() => { if (!auth.privateBlocked && auth.can('operating_reports.read'))
        void initialize(); }, [owner]);
    const enabled = !!state.capabilities?.enabled && state.capabilities.can_read && !state.denied && !auth.privateBlocked && auth.can('operating_reports.read');
    const suspended = !!state.draft || state.unknown;
    if (state.receipt) tracking.receiptID = state.receipt.request_id;
    const receiptID = tracking.receiptID;
    useEffect(() => {
        if (!enabled || suspended) return;
        const identity = `${queryKey}/${receiptID}`;
        if (tracking.applied === identity) return;
        tracking.applied = '';
        tracking.recovered = false;
        owner.invalidateReport();
        if (!latest.current) return;
        const timer = setTimeout(() => {
            tracking.applied = identity;
            const input = latest.current;
            if (input) void owner.loadReport(signal => queryOperatingReport({...input,page_size:latestSize.current,page_number:1},signal),{number:1,size:latestSize.current});
        }, 300);
        return () => clearTimeout(timer);
    }, [owner, enabled, suspended, queryKey, receiptID]);
    useEffect(() => {
        const {code} = operatingProblem(state.error);
        if (!enabled || suspended || tracking.recovered || !latest.current || !['report_changed','source_changed'].includes(code??'')) return;
        tracking.recovered = true;
        const input = latest.current;
        void owner.loadReport(signal => queryOperatingReport({...input,page_size:latestSize.current,page_number:1},signal),{number:1,size:latestSize.current});
    }, [owner, enabled, suspended, state.error]);
    return { owner, state: {...state,pending:state.pending||(enabled&&!suspended&&query&&tracking.applied!==`${queryKey}/${receiptID}`?'Загружаем…':''),reportFresh:state.reportFresh && tracking.applied === `${queryKey}/${receiptID}`}, initialize,
        report: (query: OperatingQuery) => owner.loadReport(s=>queryOperatingReport({...query,page_size:pageSize,page_number:1},s),{number:1,size:pageSize}),
        page: (number:number) => {
            const report=state.report;
            if(!report || !owner.state.reportFresh || owner.state.pending || report!==owner.state.report)return Promise.resolve();
            return owner.loadReport(signal=>queryOperatingReport({...reportExport(report),page_number:number,page_size:pageSize},signal),{number,size:pageSize});
        },
        timeline: (well: string, input: OperatingTimelineRequest, append = false) => owner.run('Загружаем интервалы…', s => queryOperatingTimeline(well, input, s), timeline => owner.set({ timeline: append && state.timeline ? { ...timeline, items: [...state.timeline.items, ...timeline.items] } : timeline, ...(append ? {} : { selected: null, history: null }) })),
        history: (well: string, interval: OperatingInterval, cursor?: string) => { if (!cursor)
            owner.set({ selected: interval, history: null }); return owner.run('Загружаем историю…', s => readOperatingHistory(well, interval.id, cursor, s), history => owner.set({ history: cursor && state.history ? { ...history, items: [...state.history.items, ...history.items] } : history })); },
        save: () => { const well = state.draft?.well_id ?? state.receipt?.well_id; if (!well)
            return Promise.resolve(); return owner.command((command, signal) => applyOperatingCommand(well, command, signal)); },
        export: () => { const report = state.report; if (!report || !owner.state.reportFresh || owner.state.pending || report!==owner.state.report)
            return Promise.resolve(); return owner.run('Готовим Excel…', s => exportOperatingReport(reportExport(report), s), blob => { owner.set({ blob }); downloadTableBlob(blob, 'operating-report.xlsx'); owner.set({ blob: null }); }); }
    };
}
