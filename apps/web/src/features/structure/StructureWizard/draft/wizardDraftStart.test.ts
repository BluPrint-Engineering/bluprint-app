import { initialDraft } from "./wizardDraftStart";

describe("initialDraft", () => {
	test("starts one tower with one empty range, the ground floor and no hall on each floor", () => {
		const [tower] = initialDraft().towers;

		expect(tower).toMatchObject({ ground: true, hall: false });
		expect(tower?.ranges).toEqual([
			expect.objectContaining({
				first: "",
				last: "",
				finals: "",
				noUnits: false,
			}),
		]);
	});
});
