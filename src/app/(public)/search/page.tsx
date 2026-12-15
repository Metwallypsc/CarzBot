import { cookies } from 'next/headers';
import { auth } from '@/auth';
import { PartsSearch } from '@/components/parts-search';
import { GUEST_COOKIE, guestIdFromCookie } from '@/lib/guest-session';
import { restoreSearch } from '@/lib/search/restore';

export default async function Page({ searchParams }: { searchParams: Promise<{q?: string|string[]}> }) {
  const {q}=await searchParams;
  const query=typeof q==='string'?q.trim().slice(0,500):'';
  if(!query)return <PartsSearch home/>;
  const userId=Number((await auth())?.user?.id)||null;
  const guestId=userId?null:guestIdFromCookie((await cookies()).get(GUEST_COOKIE)?.value);
  const restored=await restoreSearch(query,userId,guestId).catch(()=>null);
  return <PartsSearch key={restored?.eventId??query} initialQuery={query} restored={restored}/>;
}
