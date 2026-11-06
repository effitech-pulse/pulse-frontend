import test from 'node:test';
import assert from 'node:assert/strict';
import {uaID,uaTaskLink,uaSourceLink,uaURL} from '../src/lib/uaLinks.ts';
test('decimal IDs preserve int64 and reject unsafe inputs',()=>{assert.equal(uaTaskLink('9223372036854775807'),'/work/tasks/9223372036854775807');for(const id of [1,'01','0','-1','9223372036854775808','1/2'])assert.throws(()=>uaID(id));});
test('source links are allowlisted and exact, never latest or server href',()=>{assert.equal(uaSourceLink({kind:'file_check',well_id:'7',check_id:'q1_0123456789abcdef0123456789abcdef'}),'/wells/7?tab=checks&check=q1_0123456789abcdef0123456789abcdef');assert.equal(uaSourceLink({kind:'file_check_review',well_id:'7',job_id:'0123456789abcdef0123456789abcdef',review_revision:'1'}),null);assert.throws(()=>uaSourceLink({kind:'url',href:'https://evil.test'}));assert.throws(()=>uaURL('/ua/tasks',{cursor:'a'.repeat(4096)}));});
test('private file IDs retain the existing canonical Q1 source format',()=>{for(const check_id of ['19','0123456789abcdef0123456789abcdef','q1_01/23','q1_'+('A'.repeat(32))])assert.throws(()=>uaSourceLink({kind:'file_check',well_id:'7',check_id}));});
