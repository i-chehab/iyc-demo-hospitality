import type { ImageName } from "@/generated/images";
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
}: {
  id: string;
  image: ImageName;
  alt: string;
  eyebrow?: string;
  title: string;
  children: React.ReactNode;
  reverse?: boolean;
  level?: 2 | 3;
  tone?: "sand" | "night";
}) {
  const H = `h${level}` as "h2" | "h3";
  return (
    <section className={`section feature${reverse ? " feature--reverse" : ""}${tone ? ` feature--${tone}` : ""}`} aria-labelledby={`${id}-title`}>
      <div className="container feature__grid">
        <figure className="feature__media">
          <Picture name={image} alt={alt} sizes="(min-width: 960px) 50vw, 100vw" />
          <span className="cgi-chip">CGI</span>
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
