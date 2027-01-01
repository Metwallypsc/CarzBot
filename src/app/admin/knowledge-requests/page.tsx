import {requireStaff} from "@/lib/auth-guard";
import { checkEditor } from "@/lib/admin-modules";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { knowledgeRequests } from "@/db/schema";
import { KnowledgeRequestsTable } from "@/components/admin/knowledge-requests-table";

export default async function KnowledgeRequestsPage() {
  await requireStaff();
  await checkEditor('/admin/knowledge-requests');
  const rows = await db.select().from(knowledgeRequests).orderBy(desc(knowledgeRequests.createdAt));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">طلبات إضافة المعرفة</h1>
      <p className="text-sm text-muted-foreground">
        أسئلة ما لقاش الشات بوت إجابة ليها، مع اقتراحات الزوار للإجابة أو المعلومة الناقصة.
      </p>
      <KnowledgeRequestsTable rows={rows} />
    </div>
  );
}
