import 'server-only';
import { cache } from 'react';
import { sqlClient } from '@/db';
import { redirect } from 'next/navigation';

// Older installations retain the editor tables. Do not expose dead links on the V2-only schema.
const requirements: Record<string, string[]> = {
  '/admin/categories': ['part_categories'],
  '/admin/alternatives': ['parts', 'part_alternatives'],
  '/admin/synonyms': ['parts', 'part_synonyms'],
  '/admin/providers': ['service_providers'],
  '/admin/knowledge-requests': ['knowledge_requests'],
};

export const availableModules = cache(async () => {
  const tables = await sqlClient`SELECT table_name FROM information_schema.tables
    WHERE table_schema='public' AND table_name IN
      ('parts','part_categories','part_alternatives','part_synonyms','service_providers','knowledge_requests')`;
  const names = new Set(tables.map(row => String(row.table_name)));
  return (path: string) => !requirements[path] || requirements[path].every(name => names.has(name));
});

export async function checkEditor(path: string) {
  if (!(await availableModules())(path)) redirect('/admin/catalogs');
}
