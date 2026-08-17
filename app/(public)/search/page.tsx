import Link from "next/link";
import { searchParts } from "@/lib/search/query";
import { SearchBar } from "@/components/search-bar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const RELATIONSHIP_LABELS: Record<string, string> = {
  oem_aftermarket: "بديل تجاري",
  equivalent: "معادل",
  cross_reference: "مرجع مطابق",
};

const STOCK_LABELS: Record<string, string> = {
  in_stock: "متوفر",
  out_of_stock: "غير متوفر",
  unknown: "غير معروف",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";
  const results = query ? await searchParts(query) : [];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <SearchBar defaultValue={query} />

      {!query && (
        <p className="text-muted-foreground">اكتب اسم القطعة اللي بتدور عليها في خانة البحث فوق.</p>
      )}

      {query && results.length === 0 && (
        <p className="text-muted-foreground">
          مفيش نتائج لـ &quot;{query}&quot;. جرّب تكتب اسم تاني للقطعة، أو رقم الـ OEM لو متوفر معاك.
        </p>
      )}

      <div className="flex flex-col gap-4">
        {results.map((part) => (
          <Card key={part.id}>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="text-xl">{part.nameAr}</CardTitle>
                {part.nameEn && <p className="text-sm text-muted-foreground">{part.nameEn}</p>}
              </div>
              <div className="flex flex-col items-end gap-1">
                {part.categoryName && <Badge variant="secondary">{part.categoryName}</Badge>}
                {part.oemNumber && (
                  <span className="text-xs text-muted-foreground">OEM: {part.oemNumber}</span>
                )}
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div>
                <h3 className="mb-2 text-sm font-semibold">من وين تشتريها</h3>
                {part.suppliers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">مفيش موردين مسجلين لها لسه.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {part.suppliers.map((s) => (
                      <li
                        key={s.id}
                        className="flex items-center justify-between rounded-md border p-2 text-sm"
                      >
                        <div className="flex flex-col">
                          <span className="font-medium">{s.name}</span>
                          {s.phone && <span className="text-muted-foreground">{s.phone}</span>}
                        </div>
                        <div className="flex flex-col items-end">
                          {s.price && (
                            <span className="font-semibold">
                              {s.price} {s.currency}
                            </span>
                          )}
                          <Badge
                            variant={s.stockStatus === "in_stock" ? "default" : "outline"}
                            className="mt-1"
                          >
                            {STOCK_LABELS[s.stockStatus]}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {part.alternatives.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">البدائل المتاحة</h3>
                    <ul className="flex flex-col gap-2">
                      {part.alternatives.map((alt) => (
                        <li key={alt.id} className="flex items-center justify-between text-sm">
                          <Link href={`/search?q=${encodeURIComponent(alt.nameAr)}`} className="hover:underline">
                            {alt.nameAr}
                          </Link>
                          <Badge variant="outline">{RELATIONSHIP_LABELS[alt.relationshipType]}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
