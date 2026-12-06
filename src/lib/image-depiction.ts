/**
 * Whether a picture says it is not a photograph of the real thing (ADR-053 Rule B): an artist's
 * concept, illustration, render, painting or diagram. Rule B makes every such slot say so in its
 * provenance title, so the title is enough to tell. Shared by the depiction gate
 * (scripts/image-depiction.ts) and the cards' credit label.
 */
export const CONCEPT_RE =
  /artist|concept|illustrat|render|impression|computer[- ]graphic|computer[- ]generated|\bCGI?\d*\b|painting|painted|drawing|diagram|schematic|line[- ]art|\bvector\b/i;

export const says = (text: string | undefined): boolean => CONCEPT_RE.test(text ?? '');
