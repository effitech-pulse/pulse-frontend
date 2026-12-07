import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/index.ts',import.meta.url).pathname;
const helpers=()=>loadDependency('@/lib/calculationRuns',parent,{});
const base={id:3,status:'done',started_at:'2026-10-27T08:00:00Z',finished_at:'2026-10-27T08:01:36Z',wells_scored:0,alerts_count:0,error:null};
test('persisted queued has no execution duration/start and never becomes a successful result',()=>{
 const {runState,runStartedAt,runDuration,runResultLocation}=helpers();const queued={...base,state:'queued',snapshot_id:null};
 assert.equal(runState(queued),'queued');assert.equal(runStartedAt(queued),null);assert.equal(runDuration(queued,Date.parse('2026-10-27T09:00:00Z')),null);assert.equal(runResultLocation(queued),null);
});
test('execution time excludes queue; legacy fallback preserves zero/null; snapshot link is explicit',()=>{
 const {runState,runDuration,runResultLocation,runResultSummary}=helpers();
 assert.equal(runState({...base,status:'error'}),'failed');assert.equal(runState(base),'success');
 assert.equal(runDuration({...base,state:'success',execution_started_at:'2026-10-27T08:00:36Z'}),60000);
 assert.equal(runDuration({...base,status:'running',finished_at:null},Date.parse('2026-10-27T08:02:00Z')),120000);
 assert.equal(runDuration({...base,state:'failed',execution_started_at:null}),null,'failed before execution keeps null start');
 assert.equal(runDuration({...base,finished_at:'invalid'}),null);
 assert.equal(runDuration({...base,finished_at:'2026-10-27T07:00:00Z'}),null);
 assert.equal(runResultLocation(base),null);assert.equal(runResultLocation({...base,snapshot_id:'snapshot'}),'/calculation-runs?run_id=3');
 assert.match(runResultSummary(base),/0/);assert.doesNotMatch(runResultSummary({...base,wells_scored:null,alerts_count:null}),/0/);
});
