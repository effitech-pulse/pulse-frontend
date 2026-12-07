import test from 'node:test';
import assert from 'node:assert/strict';
import { connectionWindowLabel, connectionWindowSummary } from '../src/lib/connectionWindow.ts';

test('window check distinguishes missing/false/true and excludes legacy unknown from checked denominator',()=>{
 assert.equal(connectionWindowLabel(null),'Нет результата проверки связи');
 assert.equal(connectionWindowLabel(undefined),'Нет результата проверки связи');
 assert.equal(connectionWindowLabel(false),'Обнаружены признаки потери связи в окне');
 assert.equal(connectionWindowLabel(true),'Признаков потери связи не обнаружено');
 assert.equal(connectionWindowSummary([{data_ok:false},{data_ok:true},{data_ok:null},{data_ok:undefined}]),'1 из 2 проверенных окон с признаками потери связи; без результата проверки: 2');
 assert.equal(connectionWindowSummary([{data_ok:null}]),'0 из 0 проверенных окон с признаками потери связи; без результата проверки: 1');
});
