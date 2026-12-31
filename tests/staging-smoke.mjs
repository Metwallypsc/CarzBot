// Loopback only. Exercise actual requests, without storing supplier data, votes or credentials.
import assert from 'node:assert/strict';
import {request} from 'playwright';
import {randomUUID} from 'node:crypto';

const baseURL = 'http://127.0.0.1:3000';
const selected = process.argv[2] || 'all';
assert.ok(['all','feedback','offers'].includes(selected));
const run = group => selected==='all' || group===selected;
const client=await request.newContext({baseURL,extraHTTPHeaders:{origin:baseURL},maxRedirects:0});
const foreign={headers:{origin:'https://example.invalid'}};
async function expectStatus(response,status) {
  const actual=await response;
  assert.equal(actual.status(),status,new URL(actual.url()).pathname);
  return actual;
}
try {
  if (run('offers')) {
    await expectStatus(client.post('/api/admin/offers',{data:{}}),403);
    await expectStatus(client.post('/api/admin/offers',{data:{},...foreign}),403);
    console.log('PASS offer write authorization and origin rejection');
  }
  if (run('feedback')) {
    const vote={eventId:randomUUID(),resultId:'unavailable',vote:'helpful'};
    const path='/api/search-feedback';
    await expectStatus(client.post(path,{data:vote,...foreign}),403);
    await expectStatus(client.post(path,{data:{...vote,vote:'invalid'}}),400);
    await expectStatus(client.post(path,{data:vote}),401);
    await expectStatus(client.post('/api/guest-session'),204);
    await expectStatus(client.post(path,{data:vote}),404);
    console.log('PASS feedback origin, schema, identity and event ownership checks');
  }
  if (selected==='all') {
    for (const name of ['agents','review','v2-catalog']) {
      await expectStatus(client.get('/api/admin/'+name),403);
      await expectStatus(client.post('/api/admin/'+name,{data:{}}),403);
    }
    await expectStatus(client.post('/api/admin/sync-search',{data:{}}),403);
    await expectStatus(client.post('/api/search',{data:{q:'Corolla'},...foreign}),403);
    for(const q of [
      'P 83 177 Corolla 2015','P 83 177 Corolla 2022 88kw','P 83 177 Corolla 2022 1ZR-FE',
      'Honda Civic 2009 R18A1 P 28 034','3338000 Peugeot 301 left','334834 Skoda Octavia A7',
      'مساعدين امامي شمال بيجو 301 2018','مساعدين خلفي بيجو 301 2015',
    ]){
      const response=await expectStatus(client.post('/api/search',{data:{q}}),200);
      const data=await response.json();
      for (const key of ['familyParts','hits','evMatches']) assert.equal(data[key]?.length,0,q);
    }
    console.log('PASS admin access and contradictory year, engine, power, generation and side requests');
  }
} finally { await client.dispose(); }
