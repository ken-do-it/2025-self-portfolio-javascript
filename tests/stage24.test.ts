import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visitRange} from '../src/hours.ts';
import {splitHeading} from '../src/format.ts';

test('visit range retains ending time and next-day notice',()=>{
 assert.equal(visitRange('18:15',90),'18:15–19:45');
 assert.equal(visitRange('23:30',90),'23:30–01:00 (+1)');
});
test('remove institution prefix only, preserving conditions in all languages',()=>{
 for(const v of ['[무료] 행사','[공연 취소] 공연','[Free] Show','【中止】展示','[Gratis] Arte'])
   assert.equal(splitHeading(v).title,v);
 assert.deepEqual(splitHeading('[서초문화재단] [예약] 정원'),{org:'서초문화재단',title:'[예약] 정원'});
});
