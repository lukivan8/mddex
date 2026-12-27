import { z } from "zod";
import {
  buildSchema,
  BUILD_SLOTS,
  normalizeLegacyEffectCounts,
} from "../builds/build.types";
import { MCD1_GEAR_SLOTS, mcd1BuildSchema } from "../mcd1/mcd1.schema";

export const inlineSchema = z.object({
  text: z.string().max(12_000),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
});
export const descriptionSchema = z
  .array(
    z.object({
      type: z.enum(["paragraph", "heading", "bulletList", "orderedList"]),
      content: z.array(z.array(inlineSchema).max(100)).min(1).max(100),
    }),
  )
  .max(100)
  .refine(
    (value) => JSON.stringify(value).length <= 24_000,
    "Description is too long",
  );
export type Description = z.infer<typeof descriptionSchema>;
export const descriptionText = (value: Description) =>
  value
    .flatMap((block) =>
      block.content.map((line) => line.map((part) => part.text).join("")),
    )
    .join("\n");
export const tagsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(
        /^[\p{L}\p{N}][\p{L}\p{N} _+-]*$/u,
        "Use letters, numbers, spaces, +, - or _ in tags",
      ),
  )
  .max(10)
  .transform((tags) => [
    ...new Map(tags.map((tag) => [tag.toLocaleLowerCase(), tag])).values(),
  ]);
/** Every post is the same around its build, whichever game that is for. */
const postSchemas = <T extends z.ZodType>(build: T) => {
  const draft = z.object({
    build,
    name: z.string().trim().min(1).max(80),
    tags: tagsSchema,
    description: descriptionSchema.refine(
      (value) => descriptionText(value).trim().length > 0,
      "Add a description",
    ),
    displayName: z.string().trim().min(1).max(40),
    discord: z.string().trim().max(80).default(""),
  });
  const stored = draft.extend({
    id: z.uuid(),
    createdAt: z.number(),
    updatedAt: z.number(),
  });
  return {
    draft,
    post: draft.extend({
      email: z
        .email()
        .max(254)
        .transform((email) => email.toLowerCase()),
    }),
    stored,
    list: z.object({ builds: z.array(stored), hasMore: z.boolean() }),
  };
};
const sizeLimit = [
  (build: unknown) => JSON.stringify(build).length <= 36_000,
  "Build is too large",
] as const;
const NOTHING_EQUIPPED = "Equip at least one item before posting";
export const communitySchemas = {
  1: postSchemas(
    mcd1BuildSchema.refine(...sizeLimit).refine(
      (build) =>
        [build, ...(build.variants ?? [])].some(
          ({ gear, artifacts }) =>
            MCD1_GEAR_SLOTS.some((slot) => gear[slot]) ||
            artifacts.some(Boolean),
        ),
      NOTHING_EQUIPPED,
    ),
  ),
  2: postSchemas(
    z.preprocess(
      normalizeLegacyEffectCounts,
      buildSchema.refine(...sizeLimit).refine(
        (build) =>
          [build, ...(build.variants ?? [])].some((variant) =>
            BUILD_SLOTS.some((slot) => variant.slots[slot]),
          ),
        NOTHING_EQUIPPED,
      ),
    ),
  ),
};
export type CommunityBuild = z.infer<(typeof communitySchemas)[2]["stored"]>;
