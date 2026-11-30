import { isAiConcept, type AnyImageName } from "@/lib/images";
import { Picture } from "./Picture";

/** Image + editorial text split, alternating sides. */
export function Feature({
  id,
  image,
  alt,
  eyebrow,
  title,
  children,
  reverse,
  level = 2,
  tone,
  aiChip,
}: {
  id: string;
  image: AnyImageName;
  alt: string;
  eyebrow?: string;
  title: string;
  children: React.ReactNode;
  reverse?: boolean;
  level?: 2 | 3;
  tone?: "sand" | "night";
  /** localized "AI concept" label; required when `image` is an AI editorial image */
  aiChip?: string;
}) {
  const H = `h${level}` as "h2" | "h3";
  const ai = isAiConcept(image);
  if (ai && !aiChip) throw new Error(`Feature "${id}": AI editorial image ${image} needs an aiChip label`);
  return (
    <section className={`section feature${reverse ? " feature--reverse" : ""}${tone ? ` feature--${tone}` : ""}`} aria-labelledby={`${id}-title`}>
      <div className="container feature__grid">
        <figure className="feature__media">
          <Picture name={image} alt={alt} sizes="(min-width: 960px) 50vw, 100vw" />
          {ai ? <span className="cgi-chip cgi-chip--ai">{aiChip}</span> : <span className="cgi-chip">CGI</span>}
        </figure>
        <div className="feature__text">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <H id={`${id}-title`} className="section-title">
            {title}
          </H>
          {children}
        </div>
      </div>
    </section>
  );
}
