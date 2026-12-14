"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Row = {
  id: number;
  originalQuestion: string;
  userSuggestion: string;
  status: "pending" | "approved" | "rejected";
  createdAt: Date;
};

const STATUS_LABELS: Record<Row["status"], string> = {
  pending: "قيد الانتظار",
  approved: "تمت الموافقة",
  rejected: "مرفوض",
};

function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function KnowledgeRequestsTable({ rows }: { rows: Row[] }) {
  const [selected, setSelected] = useState<Row | null>(null);

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>#</TableHead>
            <TableHead>التاريخ</TableHead>
            <TableHead>السؤال الأصلي</TableHead>
            <TableHead>الحالة</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell>{row.id}</TableCell>
              <TableCell>{new Date(row.createdAt).toLocaleString("ar-EG")}</TableCell>
              <TableCell>{truncate(row.originalQuestion, 60)}</TableCell>
              <TableCell>
                <Badge variant={row.status === "pending" ? "secondary" : "outline"}>
                  {STATUS_LABELS[row.status]}
                </Badge>
              </TableCell>
              <TableCell>
                <Button variant="outline" size="sm" onClick={() => setSelected(row)}>
                  عرض التفاصيل
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                لا توجد طلبات بعد
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>طلب رقم #{selected?.id}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="flex flex-col gap-4 text-sm">
              <div>
                <div className="mb-1 font-semibold text-muted-foreground">السؤال الأصلي</div>
                <p className="whitespace-pre-wrap">{selected.originalQuestion}</p>
              </div>
              <div>
                <div className="mb-1 font-semibold text-muted-foreground">اقتراح المستخدم</div>
                <p className="whitespace-pre-wrap">{selected.userSuggestion}</p>
              </div>
              <div className="text-xs text-muted-foreground">
                {new Date(selected.createdAt).toLocaleString("ar-EG")}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
