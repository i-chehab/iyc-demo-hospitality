import { IMAGES, type ImageEntry, type ImageName } from "@/generated/images";
import { EDITORIAL_IMAGES, type EditorialImageName } from "@/generated/editorial-images";

/**
 * Two separate manifests: CGI renders (scripts/build-images.mjs) and owner-supplied AI-generated
 * editorial concept images (scripts/build-editorial-images.mjs, every name prefixed "ai-").
 * Anything rendered from EDITORIAL_IMAGES must carry an "AI concept" label in context.
 */
export type AnyImageName = ImageName | EditorialImageName;

export const ALL_IMAGES: Record<AnyImageName, ImageEntry> = { ...IMAGES, ...EDITORIAL_IMAGES };

export function isAiConcept(name: string): name is EditorialImageName {
  return Object.prototype.hasOwnProperty.call(EDITORIAL_IMAGES, name);
}

/** Full-frame image a crop was cut from (itself for full frames and CGI). */
export function baseImage(name: AnyImageName): AnyImageName {
  return isAiConcept(name) ? (EDITORIAL_IMAGES[name].base as AnyImageName) : name;
}
