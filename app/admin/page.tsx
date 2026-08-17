import { sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { chatQueries } from "@/db/schema";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// A session counts as "active now" if it asked a question in the last 5
// minutes — there's no separate page-view heartbeat, so this is derived
// straight from real chatbot usage (see app/api/chat/route.ts).
const ACTIVE_WINDOW_MINUTES = 5;
const RECENT_QUESTIONS_LIMIT = 50;

const ANSWER_TYPE_LABELS: Record<string, string> = {
  part: "قطعة غيار",
  spec: "مواصفة",
  qa: "سؤال وجواب",
  knowledge: "من المحادثات",
  curated: "توصية مؤكدة",
};

function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

async function getStats() {
  const [[totalRow], [activeRow], recentRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(chatQueries),
    db
      .select({ count: sql<number>`count(distinct ${chatQueries.sessionId})::int` })
      .from(chatQueries)
      .where(sql`${chatQueries.askedAt} > now() - (interval '1 minute' * ${ACTIVE_WINDOW_MINUTES})`),
    db
      .select({
        id: chatQueries.id,
        questionText: chatQueries.questionText,
        answerType: chatQueries.answerType,
        askedAt: chatQueries.askedAt,
      })
      .from(chatQueries)
      .orderBy(sql`${chatQueries.askedAt} desc`)
      .limit(RECENT_QUESTIONS_LIMIT),
  ]);

  return {
    totalQuestions: totalRow?.count ?? 0,
    activeUsersNow: activeRow?.count ?? 0,
    recentRows,
  };
}

export default async function AdminDashboard() {
  const session = await auth();
  const { totalQuestions, activeUsersNow, recentRows } = await getStats();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">أهلاً، {session?.user?.name ?? session?.user?.email}</h1>
        <p className="text-muted-foreground">نظرة سريعة على استخدام الشات بوت.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>إجمالي الأسئلة</CardTitle>
            <CardDescription>كل الأسئلة اللي اتسألت للشات بوت لحد دلوقتي</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-4xl font-bold">{totalQuestions.toLocaleString("ar-EG")}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>المستخدمين النشطين الآن</CardTitle>
            <CardDescription>سألوا سؤال خلال آخر {ACTIVE_WINDOW_MINUTES} دقايق</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-4xl font-bold">{activeUsersNow.toLocaleString("ar-EG")}</span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>آخر الأسئلة</CardTitle>
          <CardDescription>أحدث {RECENT_QUESTIONS_LIMIT} سؤال</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>التاريخ</TableHead>
                <TableHead>السؤال</TableHead>
                <TableHead>الإجابة</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.id}</TableCell>
                  <TableCell>{new Date(row.askedAt).toLocaleString("ar-EG")}</TableCell>
                  <TableCell>{truncate(row.questionText, 80)}</TableCell>
                  <TableCell>
                    <Badge variant={row.answerType ? "outline" : "secondary"}>
                      {row.answerType ? ANSWER_TYPE_LABELS[row.answerType] ?? row.answerType : "لم يتم العثور عليها"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {recentRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    لسه مفيش أسئلة اتسألت
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
