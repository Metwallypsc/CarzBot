import Image from "next/image";
import Link from "next/link";
import logoIcon from "@/public/brand/logo-icon.png";

export function SiteHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-6 py-3">
        <Link href="/" className="flex items-center gap-2">
          <Image src={logoIcon} alt="" width={32} height={32} className="size-8" priority />
          <span className="text-lg font-bold">VGV</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/search" className="text-muted-foreground hover:text-foreground">
            بحث
          </Link>
        </nav>
      </div>
    </header>
  );
}
