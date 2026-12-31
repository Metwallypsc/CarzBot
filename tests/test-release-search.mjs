import {readFileSync} from 'node:fs';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (process.env.NEON_BRANCH !== 'carzbot-staging' ||
    new URL(url).hostname.split('.')[0].replace(/-pooler$/, '') !== 'ep-lingering-shadow-avl4gdw7') throw Error('Staging only');
const db = postgres(url, {max: 1});
try {
  const result = await db.begin('read only', async sql => {
    const [report] = await sql.unsafe(readFileSync('infra/oracle-vps/worker/catalog_gate.sql', 'utf8'));
    return report;
  });
  const floors = {active_families:14, active_vehicles:180, active_part_groups:2000};
  console.log(result);
  if (Object.entries(result).some(([key,value])=>key in floors ? value < floors[key] : value !== 0)) process.exitCode=1;
} catch {
  console.error('Staging catalog checks unavailable');
  process.exitCode=1;
} finally {await db.end();}
