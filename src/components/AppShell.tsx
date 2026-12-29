import Link from "next/link";
import type { User } from "@prisma/client";
import { Logo, LogoMark } from "./Logo";
import { NavLinks } from "./NavLinks";
import { MobileMenu } from "./MobileMenu";
import { logout, stopImpersonating } from "@/app/login/actions";
import { ROLES } from "@/lib/format";

export function AppShell({ user, impersonator, children }: { user: User; impersonator?: User | null; children: React.ReactNode }) {
  const links =
    user.role === "ADMIN"
      ? [
          { href: "/admin", label: "Dashboard" },
          { href: "/admin/iscritti", label: "Iscritti" },
          { href: "/admin/leads", label: "Leads" },
          { href: "/admin/corsi", label: "Corsi" },
          { href: "/calendario", label: "Calendario" },
          { href: "/admin/pagamenti", label: "Pagamenti" },
          { href: "/admin/utenti", label: "Utenti" },
        ]
      : [
          { href: "/oggi", label: "Oggi" },
          { href: "/calendario", label: "Calendario" },
        ];
  const home = user.role === "ADMIN" ? "/admin" : "/oggi";
  const logoutButton = (
    <form action={logout}>
      <button className="btn-secondary btn-sm">Esci</button>
    </form>
  );

  const impersonationBar = impersonator && (
    <div className="bg-amber-400 text-amber-950 shadow">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-safe py-2 text-sm md:px-4">
        <span>
          👁 Stai vedendo l&apos;app come{" "}
          <strong>
            {user.firstName} {user.lastName}
          </strong>{" "}
          ({ROLES[user.role]}).
          <span className="hidden md:inline"> Le modifiche che fai vengono registrate come sue.</span>
        </span>
        <form action={stopImpersonating}>
          <button className="min-h-11 rounded-lg bg-amber-950 px-3 py-1.5 font-semibold text-white hover:bg-black md:min-h-0">
            Torna a {impersonator.firstName}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <div className="hidden md:block">{impersonationBar}</div>

      {/* Telefono: barra compatta fissa in alto con menu burger */}
      <header className="brand-gradient sticky top-0 z-40 pt-safe text-white shadow md:hidden">
        <div className="flex h-16 items-center justify-between gap-3 px-safe">
          <Link href={home} className="flex items-center gap-2 rounded-xl bg-white/95 px-2 py-1.5">
            <LogoMark className="h-7 w-9" />
            <span className="font-display text-lg leading-none tracking-wide brand-text">SPORTX</span>
          </Link>
          <MobileMenu
            links={links}
            userLabel={`${user.firstName} ${user.lastName} · ${ROLES[user.role]}`}
            showPassword={!impersonator}
            logoutSlot={logoutButton}
          />
        </div>
        {impersonationBar}
      </header>

      {/* Computer/tablet: logo, utente e schede */}
      <header className="brand-gradient hidden text-white shadow md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href={home} className="rounded-lg bg-white/95 px-2 py-1">
            <Logo />
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span>
              {user.firstName} {user.lastName} · <span className="text-white/70">{ROLES[user.role]}</span>
            </span>
            {!impersonator && (
              <Link href="/cambia-password" className="text-white/80 hover:text-white">
                Password
              </Link>
            )}
            <form action={logout}>
              <button className="rounded-lg bg-white/15 px-3 py-1.5 font-semibold hover:bg-white/25">Esci</button>
            </form>
          </div>
        </div>
        <NavLinks links={links} />
      </header>

      <main className="mx-auto max-w-6xl px-safe pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-6">{children}</main>
    </div>
  );
}
