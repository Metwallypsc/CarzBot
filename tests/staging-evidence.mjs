// This real transaction must always roll back, including on successful assertions.
import { stagingUrl } from '../scripts/staging.mjs';
import postgres from 'postgres';
import assert from 'node:assert/strict';

const db = postgres(stagingUrl(process.env), { ssl: 'require', max: 1, onnotice: () => {} });
const rollback = new Error('test complete');
try {
  await db.begin(async (sql) => {
    await sql.unsafe('set local search_path=carzbot_v2,pg_catalog');
    const [item] =
      await sql`SELECT * FROM evidence_queue WHERE active AND domains<2 AND state='pending' ORDER BY id LIMIT 1`;
    const [review] =
      await sql`INSERT INTO evidence_reviews(group_id,revision,previous_id,decision,reviewer,reason,refs)
      SELECT id,revision,last_id,'conflict',0,'Transactional verification',ARRAY[]::text[]
      FROM evidence_queue WHERE id=${item.id} AND revision=${item.revision} AND last_id=${item.last_id}
      RETURNING id`;
    const [after] = await sql`SELECT * FROM evidence_queue WHERE id=${item.id}`;
    assert.equal(after.state, 'conflict');
    assert.equal(after.active, item.active);
    assert.equal(after.source_proof, item.source_proof);
    assert.equal(after.last_id, review.id);
    await assert.rejects(
      sql.savepoint(async (tx) => {
        await tx`UPDATE evidence_reviews SET reason='Changed audit entry' WHERE id=${review.id}`;
      }),
      { code: 'P0001' },
    );
    await assert.rejects(
      sql.savepoint(async (tx) => {
        await tx`INSERT INTO evidence_reviews(group_id,revision,previous_id,decision,reviewer,reason,refs)
      VALUES(${item.id},${item.revision},${item.last_id},'pending',0,'Stale review test',ARRAY[]::text[])`;
      }),
      { code: '23505' },
    );
    const [identity] = await sql`SELECT brand,code FROM part_arrivals LIMIT 1`;
    const rows =
      await sql`INSERT INTO part_arrivals(brand,code,first_seen) VALUES(${identity.brand},${identity.code},now()) ON CONFLICT DO NOTHING RETURNING code`;
    assert.equal(rows.length, 0);
    throw rollback;
  });
} catch (e) {
  if (e === rollback)
    console.log(
      'PASS transaction rolled back, history immutable, stale write refused, duplicate identity ignored',
    );
  else {
    console.error('FAIL rollback test', e.code || e.name);
    process.exitCode = 1;
  }
} finally {
  await db.end();
}
