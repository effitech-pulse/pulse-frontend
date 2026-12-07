import type { OperatingCapabilities, OperatingCommand, OperatingHistory, OperatingInterval, OperatingReceipt, OperatingReport, OperatingTimeline } from '../api/operatingReports.ts';
import type { OperatingDraft } from './operatingStateDraft.ts';
import { operatingProblem } from './operatingReports.ts';
export interface OperatingPrivateState {
    capabilities: OperatingCapabilities | null;
    report: OperatingReport | null;
    reportFresh: boolean;
    reportPage:number;
    reportPageSize:number;
    timeline: OperatingTimeline | null;
    selected: OperatingInterval | null;
    history: OperatingHistory | null;
    draft: OperatingDraft | null;
    command: OperatingCommand | null;
    receipt: OperatingReceipt | null;
    blob: Blob | null;
    pending: string;
    unknown: boolean;
    conflict: boolean;
    error: unknown;
    denied: boolean;
}
const empty = (): OperatingPrivateState => ({ capabilities: null, report: null, reportFresh:false, reportPage:1, reportPageSize:50, timeline: null, selected: null, history: null, draft: null, command: null, receipt: null, blob: null, pending: '', unknown: false, conflict: false, error: null, denied: false });
/** Memory-only owner. Every async writer has both a sequence and the AuthProvider private ticket. */
export class OperatingController {
    state = empty();
    private generation = 0;
    private aborter: AbortController | null = null;
    private listeners = new Set<() => void>();
    private current: () => boolean;
    private denied: () => void;
    constructor(current: () => boolean = () => true, denied: () => void = () => { }) { this.current = current; this.denied = denied; }
    subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
    snapshot = () => this.state;
    set = (patch: Partial<OperatingPrivateState>) => { this.state = { ...this.state, ...patch }; this.listeners.forEach(fn => fn()); };
    reset = () => { this.generation++; this.aborter?.abort(); this.aborter = null; this.state = empty(); this.listeners.forEach(fn => fn()); };
    beginCommand(command: OperatingCommand) { if (this.state.pending || this.state.unknown)
        return; this.set({ command, receipt: null, error: null, conflict: false }); }
    async run<T>(label: string, work: (signal: AbortSignal) => Promise<T>, accept: (value: T) => void, mutation = false) {
        if (this.state.pending || !this.current())
            return;
        const generation = ++this.generation, aborter = new AbortController();
        this.aborter = aborter;
        this.set({ pending: label, error: null });
        const live = () => generation === this.generation && !aborter.signal.aborted && this.current();
        try {
            const result = await work(aborter.signal);
            if (live())
                accept(result);
        }
        catch (error) {
            if (live()) {
                const { status, code } = operatingProblem(error);
                if ([401, 403, 404].includes(status ?? 0)) {
                    this.reset();
                    this.set({ error, denied: true });
                    this.denied();
                }
                else if (code === 'report_changed' || code === 'source_changed')
                    this.set({ report: null, reportFresh:false, timeline: null, selected: null, history: null, blob: null, error });
                else if (mutation && status === 409)
                    this.set({ error, conflict: true, unknown: false });
                else if (mutation && status && status>=400 && status<500)
                    this.set({error,unknown:false,command:null});
                else if (mutation && (!status || status >= 500))
                    this.set({ error, unknown: true });
                else
                    this.set({ error });
            }
        }
        finally {
            if (live()) {
                this.aborter = null;
                this.set({ pending: '' });
            }
        }
    }
    /** Keep controls mounted while invalidating all output belonging to the previous filters. */
    invalidateReport() {
        if(!this.current() || this.state.draft || this.state.unknown)return;
        this.generation++;this.aborter?.abort();this.aborter=null;
        this.set({pending:'',reportFresh:false,timeline:null,selected:null,history:null,blob:null});
    }
    /** A replacement query supersedes pagination and every earlier report read. */
    async loadReport(work:(signal:AbortSignal)=>Promise<OperatingReport>, page={number:1,size:50}) {
        if(!this.current() || this.state.draft || this.state.unknown)return;
        this.invalidateReport();
        await this.run('Загружаем…',work,report=>this.set({report,reportFresh:true,reportPage:page.number,reportPageSize:page.size}));
    }
    invalidateTimeline(){this.generation++;this.aborter?.abort();this.aborter=null;this.set({pending:'',timeline:null,selected:null,history:null});}
    async command(send: (input: OperatingCommand, signal: AbortSignal) => Promise<OperatingReceipt>) { const input = this.state.command; if (!input || this.state.conflict)
        return; await this.run('Сохраняем подтверждение…', signal => send(input, signal), receipt => this.set({ receipt, unknown: false, draft: null, command: null, report: null, reportFresh:false, timeline: null, history: null, selected: null, blob: null }), true); }
}
