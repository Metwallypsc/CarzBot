import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";

export function SearchBar({ defaultValue }: { defaultValue?: string }) {
  return (
    <form action="/search" method="get" className="flex w-full max-w-xl gap-2">
      <Input
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="ابحث عن قطعة... مثلاً: طرمبة بنزين"
        className="h-12 text-base"
        autoFocus
      />
      <Button type="submit" size="lg" className="h-12 gap-2">
        <Search className="size-4" />
        بحث
      </Button>
    </form>
  );
}
