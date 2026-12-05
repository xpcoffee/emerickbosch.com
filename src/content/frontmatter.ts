import * as solidIcons from "@fortawesome/free-solid-svg-icons";
import { z } from "zod";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Names exported by `@fortawesome/free-solid-svg-icons` that are icon definitions. */
const isSolidIcon = (name: string): boolean => {
  const value = (solidIcons as Record<string, unknown>)[name];
  return name.startsWith("fa") && typeof value === "object" && value !== null && "icon" in value;
};

/** Frontmatter of `articles/*.mdx` (specs/content-model.md). Unknown fields pass through. */
export const frontmatterSchema = z
  .object({
    title: z.string().min(1),
    description: z.string().min(1),
    date: z.date(),
    lastEdit: z.date().optional(),
    faIcon: z.string().refine(isSolidIcon, {
      message: "must be an export of @fortawesome/free-solid-svg-icons",
    }),
    guid: z.string().regex(UUID_V4, "must be a UUID v4"),
    tocDepth: z.number().optional(),
  })
  .passthrough()
  .transform((data) => ({ ...data, lastEdit: data.lastEdit ?? data.date }));

export type Frontmatter = z.output<typeof frontmatterSchema>;
