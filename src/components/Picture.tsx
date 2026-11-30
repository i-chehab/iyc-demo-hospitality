import { ALL_IMAGES as IMAGES, type AnyImageName as ImageName } from "@/lib/images";

interface Props {
  name: ImageName;
  alt: string;
  sizes: string;
  /** optional art-directed crop used on portrait screens */
  portrait?: ImageName;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}

const FORMATS = [
  ["avif", "image/avif"],
  ["webp", "image/webp"],
] as const;

function srcSet(name: ImageName, fmt: string) {
  return IMAGES[name].widths.map((w) => `/images/${name}-${w}.${fmt} ${w}w`).join(", ");
}

/**
 * Responsive <picture> with AVIF/WebP/JPEG, intrinsic dimensions and a tiny blurred
 * placeholder painted behind the image (also the visible fallback if a file fails).
 */
export function Picture({ name, alt, sizes, portrait, priority, className, imgClassName }: Props) {
  const img = IMAGES[name];
  const largest = img.widths[img.widths.length - 1];
  return (
    <picture
      className={["picture", className].filter(Boolean).join(" ")}
      style={{ backgroundColor: img.color, backgroundImage: `url(${img.placeholder})` }}
    >
      {portrait &&
        FORMATS.map(([fmt, type]) => (
          <source key={`p-${fmt}`} media="(max-aspect-ratio: 4/5)" type={type} srcSet={srcSet(portrait, fmt)} sizes="100vw" />
        ))}
      {FORMATS.map(([fmt, type]) => (
        <source key={fmt} type={type} srcSet={srcSet(name, fmt)} sizes={sizes} />
      ))}
      <img
        className={imgClassName}
        src={`/images/${name}-${largest > 1600 ? 1600 : largest}.jpg`}
        srcSet={srcSet(name, "jpg")}
        sizes={sizes}
        width={img.width}
        height={img.height}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
      />
    </picture>
  );
}
