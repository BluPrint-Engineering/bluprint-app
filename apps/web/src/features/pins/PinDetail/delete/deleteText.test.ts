import { describe, expect, it } from "vitest";
import { leavesWithText } from "./deleteText";

describe("#492: the delete confirmation counts what goes with the pin", () => {
	it.each([
		[2, 1, "2 fotos e 1 comentário saem junto."],
		[1, 0, "1 foto sai junto."],
		[0, 3, "3 comentários saem junto."],
		[0, 0, "Não dá para desfazer."],
	])("%i photos and %i comments: %s", (photos, comments, text) => {
		expect(leavesWithText(photos, comments)).toBe(text);
	});
});
