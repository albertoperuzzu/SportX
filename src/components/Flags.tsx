import { toggleWhatsapp } from "@/app/admin/corsi/actions";
import { SubmitButton } from "./SubmitButton";
import { telLink, whatsappLink } from "@/lib/format";

/** Etichetta "CSEN" ben visibile per i tesserati. */
export function CsenBadge() {
  return (
    <span
      title="Tesserato CSEN"
      className="inline-flex items-center rounded-full bg-brand-orange px-2 py-0.5 text-[11px] font-bold tracking-wide text-white"
    >
      ★ CSEN
    </span>
  );
}

/** Pallino WhatsApp in sola lettura: verde = nel gruppo del corso. */
export function WhatsappDot({ on }: { on: boolean }) {
  return (
    <span
      title={on ? "Nel gruppo WhatsApp del corso" : "Non ancora nel gruppo WhatsApp"}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        on ? "bg-[#25D366]/15 text-[#128C7E]" : "bg-slate-100 text-slate-400 line-through"
      }`}
    >
      WA
    </span>
  );
}

/** Pulsante che aggiunge/toglie l'iscrizione dal gruppo WhatsApp del corso. */
export function WhatsappToggle({ enrollmentId, on, compact = false }: { enrollmentId: string; on: boolean; compact?: boolean }) {
  return (
    <form action={toggleWhatsapp}>
      <input type="hidden" name="id" value={enrollmentId} />
      <input type="hidden" name="value" value={on ? "false" : "true"} />
      <SubmitButton
        title={on ? "Togli dal gruppo WhatsApp" : "Segna come aggiunto al gruppo WhatsApp"}
        className={`btn btn-sm min-h-9 whitespace-nowrap ${
          on ? "bg-[#25D366] text-white hover:brightness-95" : "border border-dashed border-slate-300 bg-white text-slate-500 hover:bg-slate-50"
        }`}
      >
        {compact ? (on ? "✓ WA" : "+ WA") : on ? "✓ Nel gruppo WA" : "+ Gruppo WA"}
      </SubmitButton>
    </form>
  );
}

/** Pulsanti rapidi per chiamare o scrivere su WhatsApp. */
export function ContactButtons({ phone, email }: { phone?: string | null; email?: string | null }) {
  const wa = whatsappLink(phone);
  const tel = telLink(phone);
  if (!tel && !email) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {tel && (
        <a href={tel} className="btn-secondary btn-sm min-h-9">
          📞 Chiama
        </a>
      )}
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-sm min-h-9 bg-[#25D366] text-white hover:brightness-95">
          💬 WhatsApp
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} className="btn-secondary btn-sm min-h-9">
          ✉ Email
        </a>
      )}
    </div>
  );
}
