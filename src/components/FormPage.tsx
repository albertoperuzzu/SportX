import { PageHeader } from "./ui";
import { SubmitButton } from "./SubmitButton";
import Link from "next/link";

/** Pagina piccola con un solo form: titolo, ritorno alla pagina di partenza, contenuto in una scheda. */
export function FormPage({
  title,
  subtitle,
  back,
  backLabel = "Indietro",
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  back: string;
  backLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={title} subtitle={subtitle} back={{ href: back, label: backLabel }} />
      {children}
    </div>
  );
}

/**
 * Pulsanti in fondo al form: Salva grande, Annulla che torna indietro.
 * Su telefono restano attaccati al fondo dello schermo finché il form è visibile (va messo direttamente dentro il form,
 * che a sua volta sta in una .card).
 */
export function FormButtons({ back, label = "Salva", className = "" }: { back: string; label?: string; className?: string }) {
  return (
    <div
      className={`sticky bottom-0 z-10 -mx-4 grid grid-cols-3 gap-2 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-safe backdrop-blur sm:static sm:mx-0 sm:flex sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 sm:pt-2 sm:backdrop-blur-none ${className}`}
    >
      <Link href={back} className="btn-secondary min-h-12 sm:min-h-11">
        Annulla
      </Link>
      <SubmitButton className="btn-accent col-span-2 min-h-12 text-base sm:min-h-11 sm:text-sm">{label}</SubmitButton>
    </div>
  );
}
