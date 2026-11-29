import { getDict, type Locale } from "@/i18n";

/** Always-visible bilingual concept-demo disclosure. */
export function Disclosure({ locale }: { locale: Locale }) {
  const d = getDict(locale);
  const other = getDict(locale === "ar" ? "en" : "ar");
  return (
    <aside className="disclosure" aria-label={d.disclosure.label}>
      <p>
        <strong>{d.disclosure.label}</strong> <span className="disclosure__text">— {d.disclosure.text}</span>{" "}
        <span className="disclosure__other" lang={other.locale} dir={other.dir}>
          · {other.disclosure.label}
        </span>
      </p>
    </aside>
  );
}
