import Link from "next/link";
import { PageHeader } from "./ui";
import { SubmitButton } from "./SubmitButton";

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

/** Pulsanti in fondo al form: Salva grande, Annulla che torna indietro. */
export function FormButtons({ back, label = "Salva" }: { back: string; label?: string }) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
      <Link href={back} className="btn-secondary min-h-11">
        Annulla
      </Link>
      <SubmitButton className="btn-accent min-h-11 text-base sm:text-sm">{label}</SubmitButton>
    </div>
  );
}
