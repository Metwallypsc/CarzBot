import { requireStaff } from '@/lib/auth-guard';
import { AgentsConsole } from './agents-console';

export const dynamic = 'force-dynamic';

export default async function AdminAgentsPage() {
  await requireStaff();
  return <AgentsConsole />;
}
