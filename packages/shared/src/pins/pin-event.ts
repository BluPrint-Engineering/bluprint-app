import { z } from "zod";

export const PIN_COMMENT_MAX_LENGTH = 500;

export const pinEventTypes = [
	"comment",
	"completed",
	"reopened",
	"edited",
	"moved",
	"contractor_changed",
	"photos_changed",
] as const;
export const pinEventTypeSchema = z.enum(pinEventTypes);
export type PinEventType = z.infer<typeof pinEventTypeSchema>;

export const pinCommentTextSchema = z
	.string()
	.trim()
	.min(1)
	.max(PIN_COMMENT_MAX_LENGTH)
	.refine(
		(text) => !text.includes("\u0000"),
		"Comment must not contain a null character.",
	)
	.meta({
		description: "The comment, trimmed, 1 to 500 characters. No attachment.",
	});

export const createPinCommentSchema = z.object({
	text: pinCommentTextSchema,
});

export const pinEventSchema = z.object({
	id: z.uuid().meta({ description: "The event id." }),
	type: pinEventTypeSchema.meta({
		description:
			"comment is a person's text. completed, reopened, edited, moved, contractor_changed and photos_changed are written with that change. edited covers title, description or room. contractor_changed covers setting, replacing or clearing the contractor. photos_changed covers adding, replacing or deleting a photo.",
	}),
	authorId: z.string().nullable().meta({
		description: "Who did it, or null if that account was deleted.",
	}),
	authorName: z.string().nullable().meta({
		description: "That person's name, or null if the account was deleted.",
	}),
	authorImage: z
		.string()
		.meta({
			description:
				"The author’s profile photo address, or null without a photo or after account deletion.",
		})
		.nullable(),
	occurredAt: z.iso
		.datetime()
		.meta({ description: "When the line was written." }),
	text: pinCommentTextSchema.nullable().meta({
		description: "The comment text. Null on every automatic line.",
	}),
});

export const pinEventListSchema = z.object({
	items: z.array(pinEventSchema).meta({
		description: "Comments and automatic lines, oldest first.",
	}),
});

export type CreatePinComment = z.infer<typeof createPinCommentSchema>;
export type PinEvent = z.infer<typeof pinEventSchema>;
export type PinEventList = z.infer<typeof pinEventListSchema>;
