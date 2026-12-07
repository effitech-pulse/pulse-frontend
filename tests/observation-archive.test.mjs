import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observationView} from '../src/lib/deviationGraph.ts';
test('standalone archive retains all selected channels without a deviation pair',()=>{
 const archive={well_id:'9223372036854775807',source_id:'real/source',channels:['Ia','F_out'],graph_from:'2025-08-06T09:00:00.000001Z',graph_to:'2025-08-07T09:00:00.000002Z'};
 assert.deepEqual(observationView(archive),archive);
});

test('explicit interval highlight survives reopening even when the archive has a single sample',async()=>{
 const {renderToStaticMarkup}=await import('react-dom/server');
 const React=await import('react');
 const {loadDependency}=await import('./load-dependency.mjs');
 const {fileURLToPath}=await import('node:url');
 const {TelemetryChart}=loadDependency('@/components/telemetry/TelemetryChart',fileURLToPath(import.meta.url));
 const html=renderToStaticMarkup(React.createElement(TelemetryChart,{points:[{timestamp:'2025-08-06T09:00:00Z',values:{Ia:0}}],selected:['Ia'],timeBounds:['2025-08-06T09:00:00Z','2025-08-06T10:00:00Z'],highlightedRange:[0,1],zoom:[0,1],onZoom(){},cursor:null,onCursor(){}}));
 assert.match(html,/aria-label="Выделенный интервал наблюдения"/);assert.match(html,/opacity="0.15"/);assert.match(html,/<circle/);
});
test('single microsecond archive keeps full highlight and exact bounds; create rejects submicroseconds only',async()=>{
 const {observationZoom,observationSelection,observationCreateError}=await import('../src/lib/deviationGraph.ts');
 const bounds={graph_from:'2025-08-06T09:00:00.000001+03:00',graph_to:'2025-08-06T09:00:00.000002+03:00'};
 assert.deepEqual(observationZoom(bounds.graph_from,bounds.graph_to,bounds),[0,1]);
 assert.deepEqual(observationSelection([0,1],bounds),[bounds.graph_from,bounds.graph_to]);
 assert.match(observationCreateError('2025-08-06T09:00:00.000000001Z',bounds.graph_to),/микросекунд/);
 assert.equal(observationCreateError('2025-08-06T09:00:00.000001000Z',bounds.graph_to),'');
});
test('half-open observation excludes the exact right boundary without rounding microseconds',async()=>{
 const {withinObservation}=await import('../src/lib/deviationGraph.ts');
 assert.equal(withinObservation('2025-08-06T09:00:00.000001Z','2025-08-06T09:00:00.000001Z','2025-08-06T09:00:00.000002Z'),true);
 assert.equal(withinObservation('2025-08-06T09:00:00.000002Z','2025-08-06T09:00:00.000001Z','2025-08-06T09:00:00.000002Z'),false);
});
