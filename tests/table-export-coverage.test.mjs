import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
// Explicit inventory. New callsites must be classified; editors are never promoted to complete reports.
const published={
 'src/components/operating/OperatingReportTable.tsx':['operating-report-v1'],
 'src/pages/WellsPage.tsx':['wells'], 'src/pages/Dashboard.tsx':['overview-attention'], 'src/pages/PeoplePage.tsx':['people'],
 'src/pages/EventsPage.tsx':['events'], 'src/pages/MlRiskPage.tsx':['alerts'], 'src/pages/CalculationRunsPage.tsx':['calculation-runs','run-snapshot'],
 'src/pages/IntegrationsPage.tsx':['sources','ingestlogs'], 'src/pages/WellDetailPage.tsx':['complications'],
 'src/components/wells/IncidentsTab.tsx':['incidents'], 'src/components/wells/WellHistoryPanel.tsx':['wellhistory'],
 'src/components/access/UsersPanel.tsx':['access-users'], 'src/components/access/RolesPanel.tsx':['access-roles'], 'src/components/access/GroupsPanel.tsx':['access-groups'],
 'src/components/integrations/WellConnections.tsx':['connections'], 'src/components/work-records/WorkRecordsPanel.tsx':['workrecords'],
 'src/components/work-records/WorkRecordHistory.tsx':['workhistory'], 'src/components/telemetry/FileJobResult.tsx':['file-timeline','file-contributions'],
 'src/components/telemetry/DailyFlowTable.tsx':['daily-flow','daily-flow'], 'src/components/telemetry/FileJobs.tsx':['filejobs'],
 'src/components/telemetry/TelemetryWorkspace.tsx':['telemetry'], 'src/components/telemetry/ManualChecks.tsx':['manualchecks','check-contributions'],
 'src/components/events/EventDetailView.tsx':['event-timeline','event-contributions'], 'src/components/structure/DepartmentsPanel.tsx':['departments'],
 'src/components/structure/NgduPanel.tsx':['ngdu'], 'src/components/equipment/EquipmentPassportHistory.tsx':['equipmenthistory'],
};
const excluded={
 'src/components/operating/ShortfallReport.tsx':{count:2,reason:'scoped one-day shortfall assignment workflow; first-slice contract has no export action'},
 'src/components/ua/UATaskReviewQueue.tsx':{count:1,reason:'current authorised employee result review queue; no personal export under approved UA policy'},
 'src/components/ua/TeamReport.tsx':{count:2,reason:'scoped employee work and result acceptance reports; no personal export under approved UA policy'},
 'src/components/operating/DeviationsReport.tsx':{count:1,reason:'UA deviation workflow projection with personal task notes; no personal task export under UA policy'},
 'src/components/operating/OperatingTimeline.tsx':{count:1,reason:'bounded chronological intervals/gaps for selected well; dedicated report XLSX owns the full frozen export'},
 'src/components/ua/UAUsageSummary.tsx':{count:1,reason:'private personal usage summary; no personal export under approved policy'},
 'src/components/ua/UAProductReport.tsx':{count:1,reason:'closed product query family; no generic export or personal drill-down'},
 'src/components/ua/UATaskList.tsx':{count:1,reason:'personal UA task projection; personal export prohibited by approved UA policy'},
 'src/components/access/UserAccessSummary.tsx':{count:1,reason:'saved access snapshot inside account editor; private diagnostic disclosure, not a published report'},
 'src/pages/IntegrationsPage.tsx':{count:2,reason:'mapping profile editor and mapping field input form'},
 'src/components/wells/WellImportModal.tsx':{count:1,reason:'import validation preview'},
 'src/components/access/AccessPreview.tsx':{count:1,reason:'permission impact confirmation preview'},
 'src/components/access/GroupEditor.tsx':{count:1,reason:'membership/candidates input with complete replacement draft'},
 'src/components/work-records/WorkRecordPreview.tsx':{count:1,reason:'work mutation confirmation preview'},
 'src/components/telemetry/ImportTelemetry.tsx':{count:2,reason:'mapping and first rows import preview'},
 'src/components/telemetry/FileJobUpload.tsx':{count:2,reason:'mapping and first rows input preview'},
 'src/components/equipment/EquipmentPassportImport.tsx':{count:1,reason:'import issue editor'},
 'src/components/equipment/EquipmentPassportPreview.tsx':{count:1,reason:'passport mutation confirmation preview'},
};
const renderers=['src/components/common/PulseTable.tsx','src/components/common/LocalEntityTable.tsx','src/components/common/ServerEntityTable.tsx','src/components/common/LocalReportTable.tsx'];
function files(path){return readdirSync(path,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(path,entry.name)):entry.name.endsWith('.tsx')?[join(path,entry.name)]:[]);}
test('every published table has an explicit report descriptor and every editor has a named exclusion',()=>{
 let total=0;
 for(const absolute of files(join(root,'src'))){
  const path=relative(root,absolute),source=readFileSync(absolute,'utf8'),count=(source.match(/<(?:LocalEntityTable|ServerEntityTable|PulseTable|LocalReportTable|Table|table)\b/g)||[]).length;
  if(!count)continue;total+=count;
  if(renderers.includes(path)){assert.equal(count,1);continue;}
  assert.equal(count,(published[path]?.length??0)+(excluded[path]?.count??0),path);
  if(excluded[path])assert.ok(excluded[path].reason.length>15);
  for(const report of published[path]??[]){assert.ok(source.includes(`'${report}'`)||source.includes(`"${report}"`),`${path}: ${report}`);}
 }
 assert.ok(total>=45);
});
