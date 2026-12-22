"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive } from "./MobileMenu";

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
      {links.map((l) => {
        const active = isActive(l.href, pathname);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-t-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition ${
              active ? "bg-slate-50 text-brand-green" : "text-white/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
