import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTeamReport,parseTeamReportDetails} from '../src/lib/teamReport.ts';
const metric=value=>({value,reason:null});
const quality=()=>({available:true,reason:'',coverage:{complete:true,reason:null},tracking_started_at:'2026-12-01T10:00:00.000000Z',first_accepted:metric('8'),first_returned:metric('2'),first_reviewed:metric('10'),first_acceptance_percent:'80.0',closing_pending_reviews:metric('3'),other_review_decisions:metric('1')});
const payload=q=>({window:{from:'2026-12-02',to:'2026-12-08',timezone:'Europe/Moscow'},view_id:'team-v1:test',coverage:{complete:false,reason:'external_history_expired'},sources:[],employees:[{employee:{account_id:'9007199254740993',display_name:'Технолог',active:true},...Object.fromEntries(['opening_open','closing_open','closing_overdue','assigned_tasks','completed_tasks','completion_events','actions'].map(k=>[k,metric('0')])),quality:q}]});
test('quality preserves server 8/2/10/3/80.0 independently from external coverage',()=>{
 const report=parseTeamReport(payload(quality()));const q=report.employees[0].quality;
 assert.equal(q.first_accepted.value,'8');assert.equal(q.first_returned.value,'2');assert.equal(q.first_reviewed.value,'10');assert.equal(q.closing_pending_reviews.value,'3');assert.equal(q.other_review_decisions.value,'1');assert.equal(q.first_acceptance_percent,'80.0');assert.equal(q.coverage.complete,true);
});
test('quality retains null, known zero and incomplete coverage reasons without inventing a percent',()=>{
 const raw={...quality(),available:false,reason:'review_coverage_incomplete',coverage:{complete:false,reason:'review_tracking_not_started'},first_reviewed:metric('0'),first_accepted:{value:null,reason:'history_incomplete'},first_acceptance_percent:null};
 const q=parseTeamReport(payload(raw)).employees[0].quality;
 assert.equal(q.first_accepted.value,null);assert.equal(q.first_reviewed.value,'0');assert.equal(q.first_acceptance_percent,null);assert.equal(q.coverage.reason,'review_tracking_not_started');assert.equal(q.tracking_started_at,'2026-12-01T10:00:00.000000Z');
 const empty=parseTeamReport(payload({...quality(),available:false,reason:'no_reviewed_tasks',first_reviewed:metric('0'),first_acceptance_percent:null})).employees[0].quality;assert.equal(empty.reason,'no_reviewed_tasks');
});
test('quality rejects malformed percent and counters, keeps decimal zero percent',()=>{
 for(const value of [80,'80','100.1','-0.1','NaN'])assert.throws(()=>parseTeamReport(payload({...quality(),first_acceptance_percent:value})));
 assert.equal(parseTeamReport(payload({...quality(),first_acceptance_percent:'0.0'})).employees[0].quality.first_acceptance_percent,'0.0');
 assert.throws(()=>parseTeamReport(payload({...quality(),first_reviewed:metric(10)})));
 assert.throws(()=>parseTeamReport(payload({...quality(),first_accepted:{value:null,reason:null}})));
});
test('old backend explicitly leaves quality unavailable without fabricating review facts',()=>{
 const q=parseTeamReport(payload({available:false,reason:'review_verdict_unavailable'})).employees[0].quality;
 assert.equal(q.available,false);assert.equal(q.first_acceptance_percent,null);assert.equal(q.first_accepted.value,null);assert.equal(q.coverage.complete,false);
});
const submission={submission_id:'9007199254740993',task_id:'51',completion_revision:'7',attempt_number:'1',submitted_at:'2026-12-03T09:00:00Z',submitted_by:{account_id:'8',display_name:'Оператор',active:true},assignee:{account_id:'8',display_name:'Оператор',active:true},completion:{kind:'self_reported',note:'Frozen result'},links:[],state:'pending',resolution:null,actions:{accept:false,return:false}};
test('historical pending detail preserves frozen submission rather than latest task data',()=>{
 const raw={window:payload(quality()).window,view_id:'team-v1:test',next_cursor:null,items:[{id:'r:9007199254740993',occurred_at:submission.submitted_at,source_id:'pulse-task-reviews',action:'pending',task_id:'51',object_id:'51',title:'Historical title',actor:submission.submitted_by,assignee:submission.assignee,status:'completed',due_date:'2026-12-04',completion:submission.completion,reason:null,review:submission}]};
 const d=parseTeamReportDetails(raw).items[0];assert.equal(d.review.submission_id,'9007199254740993');assert.equal(d.review.state,'pending');assert.equal(d.review.resolution,null);assert.equal(d.review.completion.note,'Frozen result');
 assert.throws(()=>parseTeamReportDetails({...raw,items:[{...raw.items[0],review:{...submission,task_id:'52'}}]}));
});
