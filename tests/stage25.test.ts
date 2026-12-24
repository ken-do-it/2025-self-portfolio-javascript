import {test} from 'node:test';
import assert from 'node:assert/strict';
import {splitHeading} from '../src/format.ts';

test('Spanish institutions keep booking and cancellation labels in titles',()=>{
 for(const org of ['Museo de Seúl','Biblioteca Central','Fundación Cultural de Seocho','Centro Cultural del Sur']){
   assert.deepEqual(splitHeading('['+org+'] [Reserva] Arte'),{org,title:'[Reserva] Arte'});
 }
 for(const title of ['[Cancelado] Arte','[Gratis] Arte','[Museo de Seúl]'])
   assert.equal(splitHeading(title).title,title);
});
