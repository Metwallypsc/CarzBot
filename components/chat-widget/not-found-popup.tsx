"use client";

import { useActionState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  submitKnowledgeRequestAction,
  type KnowledgeRequestState,
} from "@/lib/actions/knowledge-requests";

function SuggestionForm({ question, onSubmitted }: { question: string; onSubmitted: () => void }) {
  const [state, formAction, pending] = useActionState<KnowledgeRequestState, FormData>(
    submitKnowledgeRequestAction,
    undefined
  );

  useEffect(() => {
    if (state?.success) onSubmitted();
  }, [state, onSubmitted]);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="originalQuestion" value={question} />
      <p className="text-sm text-muted-foreground">
        يمكنك مساعدتنا في تطوير قاعدة المعرفة. اكتب السؤال والإجابة المتوقعة أو أي معلومات إضافية
        تريد إضافتها، وسيتم إرسالها إلى مدير النظام لمراجعتها.
      </p>
      <Textarea name="userSuggestion" rows={6} required placeholder="اكتب هنا..." />
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "جارٍ الإرسال..." : "إرسال"}
      </Button>
    </form>
  );
}

export function NotFoundPopup({
  question,
  onClose,
}: {
  question: string | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={question !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>الإجابة غير متوفرة في قاعدة البيانات لدينا</DialogTitle>
        </DialogHeader>
        {/* Keyed by question so each new "not found" gets a fresh form state
            instead of showing a stale success/error from a previous ticket. */}
        {question && <SuggestionForm key={question} question={question} onSubmitted={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
