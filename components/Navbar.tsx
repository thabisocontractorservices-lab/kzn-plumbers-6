import Image from "next/image";
import Link from "next/link";
import { AuthNav } from "@/components/AuthNav";
import { MobileMenu } from "@/components/MobileMenu";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-brand shadow-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6" aria-label="Primary navigation">
        <Link href="/" className="flex min-w-0 items-center" aria-label="KZN Plumbers Directory home">
          <Image src="/logo.svg" alt="" width={180} height={36} priority className="h-9 w-auto brightness-0 invert" />
        </Link>

        <div className="flex items-center gap-2">
          <Link href="/#how-it-works" className="hidden md:inline-flex rounded-lg px-3 py-2 text-sm font-bold text-white hover:bg-white/10">How it works</Link>
          <AuthNav />
          <MobileMenu />
        </div>
      </nav>
    </header>
  );
}
