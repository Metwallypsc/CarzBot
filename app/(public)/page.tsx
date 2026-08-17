import { SearchBar } from "@/components/search-bar";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold">VGV</h1>
      <p className="text-xl font-medium text-foreground">كل ما تبحث عنه</p>
      <SearchBar />
      <p className="max-w-md text-sm text-muted-foreground">
        اكتب اسم أي قطعة غيار، حتى لو بالاسم العامي — هنوريك القطعة الأساسية وبدائلها ومين بيبيعها.
      </p>
    </div>
  );
}
