/**
 * Empty photo slots ("Photo to come" with the brief of what to photograph) are a shot list for
 * editors: shown on previews and locally, never on the production site. There a section without
 * a photo simply has no image (the text takes the width).
 *
 * Set at build time in next.config.ts (env SHOW_MEDIA_PLACEHOLDERS).
 */
export const SHOW_MEDIA_PLACEHOLDERS = process.env.SHOW_MEDIA_PLACEHOLDERS === "1";

/** True when a media slot will show something: a filled image, or (outside production) its brief. */
export const showsMedia = (filled: boolean, brief?: string | null) => filled || (SHOW_MEDIA_PLACEHOLDERS && !!brief);
