import { z } from "zod";

export const TUTORIAL_CHAPTERS = [
	"structure.towers",
	"structure.areas",
	"structure.types",
	"structure.disciplines",
	"structure.preview",
] as const;

export const tutorialChapterSchema = z.enum(TUTORIAL_CHAPTERS).meta({
	description:
		"A chapter of the Montar estrutura wizard tutorial, one per step.",
	example: "structure.towers",
});

export type TutorialChapter = z.infer<typeof tutorialChapterSchema>;

export const tutorialSeenSchema = z.object({
	seen: z
		.array(tutorialChapterSchema)
		.meta({ description: "The chapters this person has already seen." }),
});

export type TutorialSeen = z.infer<typeof tutorialSeenSchema>;

export const markTutorialSeenSchema = z.object({
	chapters: z
		.array(tutorialChapterSchema)
		.min(1)
		.max(TUTORIAL_CHAPTERS.length)
		.meta({ description: "Chapters to mark as seen. Repeats are ignored." }),
});

export type MarkTutorialSeen = z.infer<typeof markTutorialSeenSchema>;
