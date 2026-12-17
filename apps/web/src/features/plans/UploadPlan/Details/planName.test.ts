import { describe, expect, test } from "vitest";
import { nameHint, suggestedPlanName } from "./planName";

describe("suggested plan name (#480)", () => {
	test("uses the page title, or the file and page number when the page has none", () => {
		expect(
			suggestedPlanName({
				fileName: "obra.pdf",
				pageTitle: "Pavimento tipo",
				page: 1,
				ready: true,
			}),
		).toEqual({ name: "Pavimento tipo", source: "page" });
		expect(
			suggestedPlanName({
				fileName: "obra.pdf",
				pageTitle: null,
				page: 2,
				ready: true,
			}),
		).toEqual({ name: "obra, página 2", source: "file" });
		expect(
			suggestedPlanName({
				fileName: "planta.jpg",
				pageTitle: null,
				page: null,
				ready: true,
			}),
		).toEqual({ name: "planta", source: "file" });
		expect(
			suggestedPlanName({
				fileName: "planta.jpg",
				pageTitle: null,
				page: null,
				ready: false,
			}),
		).toBeNull();
	});

	test("names the hint from the source, and editing has none", () => {
		expect(nameHint("page")).toBe("Veio do título da página no PDF.");
		expect(nameHint("file")).toBe("Veio do nome do arquivo.");
		expect(nameHint(null)).toBeNull();
	});
});
