import Link from "next/link";
import type { ChatAnswer } from "@/lib/chatbot/search";
import { Badge } from "@/components/ui/badge";

export function AnswerCard({ answer }: { answer: NonNullable<ChatAnswer> }) {
  if (answer.type === "part") {
    const { part } = answer;
    return (
      <div className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-sm">
        <div className="font-semibold">{part.nameAr}</div>
        {part.oemNumber && (
          <div className="text-xs text-muted-foreground">OEM: {part.oemNumber}</div>
        )}
        {/* Usually the actual answer to a technical question (bulb codes,
            fitment notes, warnings) — worth showing above suppliers. */}
        {part.description && <p className="whitespace-pre-wrap">{part.description}</p>}
        {part.suppliers.length > 0 && (
          <div>
            <div className="text-xs font-medium text-muted-foreground">من وين تشتريها</div>
            <ul className="flex flex-col gap-1">
              {part.suppliers.map((s) => (
                <li key={s.id} className="flex justify-between">
                  <span>{s.name}</span>
                  {s.price && (
                    <span className="font-medium">
                      {s.price} {s.currency}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {part.alternatives.length > 0 && (
          <div>
            <div className="text-xs font-medium text-muted-foreground">البدائل</div>
            <ul className="flex flex-wrap gap-1">
              {part.alternatives.map((a) => (
                <li key={a.id}>
                  <Badge variant="outline">{a.nameAr}</Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link
          href={`/search?q=${encodeURIComponent(part.nameAr)}`}
          className="text-xs text-primary hover:underline"
        >
          شوف التفاصيل الكاملة
        </Link>
      </div>
    );
  }

  if (answer.type === "spec") {
    const { spec } = answer;
    return (
      <div className="flex flex-col gap-1 rounded-lg border bg-card p-3 text-sm">
        <div className="text-xs text-muted-foreground">{spec.modelName}</div>
        <div>
          <span className="font-semibold">{spec.specKey}:</span> {spec.specValue}
        </div>
      </div>
    );
  }

  if (answer.type === "curated") {
    const { recommendation } = answer;
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-primary/40 bg-card p-3 text-sm">
        <div className="text-xs text-muted-foreground">{recommendation.need}</div>
        <div className="font-semibold">{recommendation.recommendation}</div>
        {recommendation.details && (
          <p className="whitespace-pre-wrap text-muted-foreground">{recommendation.details}</p>
        )}
        <Badge variant="default" className="w-fit">
          ترشيح مؤكد
        </Badge>
      </div>
    );
  }

  if (answer.type === "qa") {
    const { qa } = answer;
    return (
      <div className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-sm">
        <p className="whitespace-pre-wrap">{qa.answerText}</p>
        <div className="border-t pt-2 text-xs text-muted-foreground">
          رداً على: {qa.questionText}
        </div>
        {qa.category && (
          <Badge variant="secondary" className="w-fit">
            {qa.category}
          </Badge>
        )}
      </div>
    );
  }

  const { entry } = answer;
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-sm">
      <p className="whitespace-pre-wrap">{entry.messageText}</p>
      {entry.category && <Badge variant="secondary">{entry.category}</Badge>}
    </div>
  );
}
