import { z } from "zod";
import { isKnownIcon } from "~/utils/fontAwesome";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Frontmatter of `articles/*.mdx` (specs/content-model.md). Unknown fields pass through. */
export const frontmatterSchema = z
  .object({
    title: z.string().min(1),
    description: z.string().min(1),
    date: z.date(),
    lastEdit: z.date().optional(),
    faIcon: z.string().refine(isKnownIcon, {
      message:
        "must be an icon listed in ICONS in src/utils/fontAwesome.tsx (import it there first)",
    }),
    guid: z.string().regex(UUID_V4, "must be a UUID v4"),
    tocDepth: z.number().optional(),
  })
  .passthrough()
  .transform((data) => ({ ...data, lastEdit: data.lastEdit ?? data.date }));

export type Frontmatter = z.output<typeof frontmatterSchema>;
