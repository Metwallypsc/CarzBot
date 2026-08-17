"use client";

import { useActionState, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type FieldConfig = {
  name: string;
  label: string;
  type: "text" | "number" | "textarea" | "select";
  required?: boolean;
  options?: { value: string; label: string }[];
};

export type ColumnConfig<T> = {
  key: keyof T;
  label: string;
  // Plain data, not a function — ColumnConfig crosses the server/client
  // boundary as a prop (pages that use EntityCrud are Server Components),
  // and only "use server" actions may cross that boundary as callables.
  valueLabels?: Record<string, string>;
};

export type ActionState = { error?: string } | undefined;

interface EntityCrudProps<T extends { id: number }> {
  title: string;
  rows: T[];
  columns: ColumnConfig<T>[];
  fields: FieldConfig[];
  createAction: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  updateAction: (
    id: number,
    prevState: ActionState,
    formData: FormData
  ) => Promise<ActionState>;
  deleteAction: (id: number) => Promise<ActionState>;
}

function EntityForm({
  fields,
  action,
  defaultValues,
  submitLabel,
}: {
  fields: FieldConfig[];
  action: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  defaultValues?: Record<string, string>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {fields.map((field) => (
        <div key={field.name} className="flex flex-col gap-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          {field.type === "textarea" ? (
            <Textarea
              id={field.name}
              name={field.name}
              required={field.required}
              defaultValue={defaultValues?.[field.name]}
            />
          ) : field.type === "select" ? (
            <Select name={field.name} defaultValue={defaultValues?.[field.name]}>
              <SelectTrigger id={field.name}>
                <SelectValue placeholder={field.label} />
              </SelectTrigger>
              <SelectContent>
                {field.options?.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              id={field.name}
              name={field.name}
              type={field.type}
              required={field.required}
              defaultValue={defaultValues?.[field.name]}
            />
          )}
        </div>
      ))}
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "جارٍ الحفظ..." : submitLabel}
      </Button>
    </form>
  );
}

export function EntityCrud<T extends { id: number } & Record<string, unknown>>({
  title,
  rows,
  columns,
  fields,
  createAction,
  updateAction,
  deleteAction,
}: EntityCrudProps<T>) {
  const [addOpen, setAddOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<T | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{title}</h1>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button>إضافة جديد</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>إضافة {title}</DialogTitle>
            </DialogHeader>
            <EntityForm fields={fields} action={createAction} submitLabel="إضافة" />
          </DialogContent>
        </Dialog>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((col) => (
              <TableHead key={String(col.key)}>{col.label}</TableHead>
            ))}
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              {columns.map((col) => (
                <TableCell key={String(col.key)}>
                  {col.valueLabels
                    ? (col.valueLabels[String(row[col.key])] ?? String(row[col.key] ?? ""))
                    : String(row[col.key] ?? "")}
                </TableCell>
              ))}
              <TableCell className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditingRow(row)}>
                  تعديل
                </Button>
                <form
                  action={async () => {
                    await deleteAction(row.id);
                  }}
                >
                  <Button variant="destructive" size="sm" type="submit">
                    حذف
                  </Button>
                </form>
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={columns.length + 1} className="text-center text-muted-foreground">
                لا توجد بيانات بعد
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <Dialog open={editingRow !== null} onOpenChange={(open) => !open && setEditingRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تعديل {title}</DialogTitle>
          </DialogHeader>
          {editingRow && (
            <EntityForm
              fields={fields}
              action={updateAction.bind(null, editingRow.id)}
              defaultValues={Object.fromEntries(
                Object.entries(editingRow).map(([k, v]) => [k, v == null ? "" : String(v)])
              )}
              submitLabel="حفظ"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
