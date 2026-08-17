"use client";

import { useState } from "react";
import { MessageCircle, X, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatAnswer } from "@/lib/chatbot/search";
import { AnswerCard } from "./answer-card";
import { NotFoundPopup } from "./not-found-popup";

type Message =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "bot"; answer: NonNullable<ChatAnswer> }
  | { id: string; role: "bot-not-found"; question: string };

function makeId() {
  return Math.random().toString(36).slice(2);
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [popupQuestion, setPopupQuestion] = useState<string | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setMessages((prev) => [...prev, { id: makeId(), role: "user", text }]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data: { answer: ChatAnswer } = await res.json();

      if (data.answer) {
        setMessages((prev) => [...prev, { id: makeId(), role: "bot", answer: data.answer! }]);
      } else {
        setMessages((prev) => [...prev, { id: makeId(), role: "bot-not-found", question: text }]);
        setPopupQuestion(text);
      }
    } catch {
      setMessages((prev) => [...prev, { id: makeId(), role: "bot-not-found", question: text }]);
      setPopupQuestion(text);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button
        onClick={() => setOpen((v) => !v)}
        size="icon"
        className="fixed bottom-4 right-4 z-50 size-14 rounded-full shadow-lg"
        aria-label="مساعد VGV"
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </Button>

      {open && (
        <div className="fixed bottom-20 right-4 z-50 flex h-[500px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-lg border bg-background shadow-xl">
          <div className="border-b p-3 font-semibold">مساعد VGV</div>

          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
            {messages.length === 0 && (
              <p className="text-sm text-muted-foreground">
                اسألني عن أي قطعة غيار أو موديل أو معلومة عن عربيتك
              </p>
            )}
            {messages.map((m) => {
              if (m.role === "user") {
                return (
                  <div
                    key={m.id}
                    className="max-w-[85%] self-end rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
                  >
                    {m.text}
                  </div>
                );
              }
              if (m.role === "bot") {
                return (
                  <div key={m.id} className="max-w-[90%] self-start">
                    <AnswerCard answer={m.answer} />
                  </div>
                );
              }
              return (
                <div key={m.id} className="max-w-[90%] self-start text-sm text-muted-foreground">
                  الإجابة غير متوفرة في قاعدة البيانات لدينا.
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto p-0 ps-1"
                    onClick={() => setPopupQuestion(m.question)}
                  >
                    ساعدنا نطوّر قاعدة المعرفة
                  </Button>
                </div>
              );
            })}
            {loading && <p className="text-sm text-muted-foreground">جارٍ البحث...</p>}
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t p-3">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اكتب سؤالك..."
              disabled={loading}
            />
            <Button type="submit" size="icon" disabled={loading}>
              <Send className="size-4" />
            </Button>
          </form>
        </div>
      )}

      <NotFoundPopup question={popupQuestion} onClose={() => setPopupQuestion(null)} />
    </>
  );
}
