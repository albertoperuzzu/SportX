/** Telefono: barra azioni fissa in basso, sopra la barra Home di iPhone. Da tablet in su non viene mostrata. */
export function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Spazio in fondo alla pagina, perché la barra non copra l'ultimo contenuto */}
      <div className="h-[calc(4.5rem+env(safe-area-inset-bottom))] sm:hidden" aria-hidden="true" />
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-safe pt-2 pb-safe shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur sm:hidden">
        <div className="flex gap-2 [&>*]:min-h-12 [&>*]:flex-1">{children}</div>
      </nav>
    </>
  );
}

/** Pulsante "+ Altro" della barra in basso: apre un piccolo menu verso l'alto. */
export function BottomBarMore({ label = "+ Altro", children }: { label?: string; children: React.ReactNode }) {
  return (
    <details className="group relative">
      <summary className="btn-secondary h-full w-full list-none [&::-webkit-details-marker]:hidden">{label}</summary>
      <div className="absolute right-0 bottom-full mb-2 w-60 rounded-xl border border-slate-200 bg-white p-1 shadow-xl [&>a]:flex [&>a]:min-h-12 [&>a]:items-center [&>a]:rounded-lg [&>a]:px-4 [&>a]:font-semibold [&>a]:active:bg-slate-100">
        {children}
      </div>
    </details>
  );
}
