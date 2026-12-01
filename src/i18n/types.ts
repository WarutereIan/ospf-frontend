/**
 * Pure i18n types (no runtime imports), shared by the locale files, core.ts and
 * vite.config.ts (which reads the locale files to build offline.html).
 */
/** A pluralised message. `zero` is used when count === 0 (optional). */
export interface PluralMessage {
  zero?: string;
  one: string;
  other: string;
}

export type MessageLeaf = string | PluralMessage;

/** Deep-partial of a message tree (used for non-source locales). */
export type PartialMessages<T> = {
  [K in keyof T]?: T[K] extends string ? string : T[K] extends PluralMessage ? PluralMessage : PartialMessages<T[K]>;
};

type Join<P extends string, K extends string> = P extends "" ? K : `${P}.${K}`;

/** Dotted paths to every leaf of a message tree. */
export type MessagePaths<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? Join<P, K>
    : T[K] extends PluralMessage
      ? Join<P, K>
      : MessagePaths<T[K], Join<P, K>>;
}[keyof T & string];

