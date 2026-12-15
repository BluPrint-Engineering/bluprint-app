import { TUTORIAL_CHAPTERS, type TutorialChapter } from "@bluprint/shared";
import { describe, expect, it } from "vitest";
import { dueChapter } from "./dueChapter";
import { chapterOfSection, stopsFor } from "./tourStops";
import { reachedSection } from "./useReachedSection";

const ONE_TOWER = { extending: false, towers: 1 };
const none = new Set<TutorialChapter>();

describe("dueChapter", () => {
	it("is the chapter of the step when the account has not seen it", () => {
		expect(
			dueChapter({
				ready: true,
				seen: none,
				chapter: "structure.towers",
				layout: "mobile",
				where: ONE_TOWER,
			}),
		).toBe("structure.towers");
	});

	it("is nothing once the chapter is seen", () => {
		expect(
			dueChapter({
				ready: true,
				seen: new Set<TutorialChapter>(["structure.towers"]),
				chapter: "structure.towers",
				layout: "desktop",
				where: ONE_TOWER,
			}),
		).toBeUndefined();
	});

	it("is nothing while the account is unread or the read failed", () => {
		expect(
			dueChapter({
				ready: false,
				seen: none,
				chapter: "structure.towers",
				layout: "mobile",
				where: ONE_TOWER,
			}),
		).toBeUndefined();
	});

	it("is nothing for a chapter without stops", () => {
		expect(
			dueChapter({
				ready: true,
				seen: none,
				chapter: "structure.preview",
				layout: "desktop",
				where: ONE_TOWER,
			}),
		).toBeUndefined();
	});
});

describe("the chapter of step 1", () => {
	it("has three stops on a phone and four on a desktop, the preview last", () => {
		const phone = stopsFor("structure.towers", "mobile", ONE_TOWER);
		const desktop = stopsFor("structure.towers", "desktop", ONE_TOWER);

		expect(phone.map((stop) => stop.target)).toEqual([
			"range",
			"finals",
			"help",
		]);
		expect(desktop.map((stop) => stop.target)).toEqual([
			"range",
			"finals",
			"help",
			"preview",
		]);
	});

	it("is the same when adding floors to a tower", () => {
		expect(
			stopsFor("structure.towers", "desktop", {
				...ONE_TOWER,
				extending: true,
			}),
		).toEqual(stopsFor("structure.towers", "desktop", ONE_TOWER));
	});

	it("never has more than four stops in a row, in any chapter or layout", () => {
		for (const chapter of TUTORIAL_CHAPTERS) {
			for (const layout of ["mobile", "desktop"] as const) {
				expect(stopsFor(chapter, layout, ONE_TOWER).length).toBeLessThanOrEqual(
					4,
				);
			}
		}
	});
});

describe("chapterOfSection", () => {
	it("names the chapter after the step", () => {
		expect(chapterOfSection("disciplines")).toBe("structure.disciplines");
	});
});

describe("reachedSection on a desktop", () => {
	const sections = [
		{ id: "towers", top: -900 },
		{ id: "areas", top: 300 },
		{ id: "types", top: 700 },
		{ id: "disciplines", top: 1400 },
	] as const;

	it("is the lowest section whose top passed the middle of the window", () => {
		expect(reachedSection(sections, 800)).toBe("areas");
	});

	it("is the first section at the top of the page", () => {
		expect(
			reachedSection(
				[
					{ id: "towers", top: 120 },
					{ id: "areas", top: 900 },
				],
				800,
			),
		).toBe("towers");
	});

	it("is the last section when all passed", () => {
		expect(
			reachedSection(
				[
					{ id: "towers", top: -3000 },
					{ id: "areas", top: -2000 },
					{ id: "types", top: -1000 },
					{ id: "disciplines", top: -200 },
				],
				800,
			),
		).toBe("disciplines");
	});
});
