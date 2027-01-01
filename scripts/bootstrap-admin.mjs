// Provision from private environment variables. Do not pass credentials on the command line.
import postgres from 'postgres';

const target = process.argv.find(v => v.startsWith('--target='))?.split('=')[1] ?? 'staging';
const production = target === 'prod';
const expected = production ? 'ep-royal-mud-avtkxy4c' : 'ep-lingering-shadow-avl4gdw7';
const url = production ? process.env.MAIN_DATABASE_URL : process.env.DATABASE_URL;
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const hash = process.env.ADMIN_PASSWORD_HASH?.trim();
const promoteOnly = process.argv.includes('--promote-existing');

function stop(reason) { console.error(reason); process.exit(1); }
if (!['staging','prod'].includes(target) || (production && !process.argv.includes('--confirm-prod')))
  stop('Use --target=staging or --target=prod --confirm-prod after staging approval.');
if (!url || !URL.canParse(url) || new URL(url).hostname.split('.')[0].replace(/-pooler$/, '') !== expected ||
    !new URL(url).hostname.endsWith('.neon.tech')) stop('Database target mismatch.');
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255)
  stop('A private ADMIN_EMAIL is required.');
if (!promoteOnly && !/^\$2[aby]\$1[2-5]\$[./A-Za-z0-9]{53}$/.test(hash ?? ''))
  stop('Provide ADMIN_PASSWORD_HASH with bcrypt cost 12–15, or use the private PowerShell prompt.');

if (promoteOnly && process.env.CONFIRM_OWNER_EMAIL?.trim().toLowerCase() !== email)
  stop('Repeat the verified owner address privately to authorize this promotion.');

const db = postgres(url, {ssl:'require',max:1, onnotice:()=>{}});
try {
  await db.begin('isolation level serializable', async sql => {
    const users = await sql`SELECT id, role FROM public.users WHERE lower(email)=${email} FOR UPDATE`;
    if (users.length > 1 || (!users.length && promoteOnly)) throw Error();
    if (users.length) {
      const {id,role} = users[0];
      if (role === 'admin') {
        if(!promoteOnly) throw Error();
        const google = await sql`SELECT 1 FROM public.google_identities WHERE user_id=${id}`;
        if(google.length!==1) throw Error();
        return;
      }
      if (!promoteOnly || role !== 'viewer') throw Error();
      const identity = await sql`SELECT 1 FROM public.google_identities WHERE user_id=${id}`;
      if (identity.length !== 1) throw Error();
      await sql`UPDATE public.users SET role='admin' WHERE id=${id}`;
      await sql`INSERT INTO public.account_security(user_id,session_epoch) VALUES (${id},1)
        ON CONFLICT (user_id) DO UPDATE SET session_epoch=account_security.session_epoch+1`;
    } else {
      await sql`INSERT INTO public.users(email,password_hash,name,role)
        VALUES (${email},${hash},'CarzBot Admin','admin')`;
    }
    const [check] = await sql`SELECT role FROM public.users WHERE lower(email)=${email}`;
    if (check?.role !== 'admin') throw Error();
  });
  console.log(target, 'admin role verified. Existing passwords are unchanged.');
} catch {
  console.error('Admin setup rolled back. Only an explicitly confirmed, Google-linked viewer can be promoted.');
  process.exitCode=1;
} finally {await db.end();}
