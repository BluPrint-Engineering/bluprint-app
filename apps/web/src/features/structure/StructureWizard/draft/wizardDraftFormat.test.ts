import { draftOf } from "./wizardDraftFixtures";
import {
	restoreWizardDraft,
	storedWizardDraftSchema,
	storeWizardDraft,
	type WizardDraft,
} from "./wizardDraftFormat";

describe("a draft restored after the tab reloaded", () => {
	const unique = (items: { key: string }[]) =>
		new Set(items.map(({ key }) => key)).size === items.length;

	const loadDraftModules = async () => ({
		...(await import("./wizardDraftEdits")),
		...(await import("./wizardDraftFormat")),
		...(await import("./wizardDraftRules")),
		...(await import("./wizardDraftStart")),
	});

	test("gives new towers, typologies and rules keys it does not already hold", async () => {
		vi.resetModules();
		const firstPage = await loadDraftModules();
		const stored: unknown = JSON.parse(
			JSON.stringify(
				firstPage.storeWizardDraft(
					firstPage.withNewRule(firstPage.initialDraft()),
				),
			),
		);
		vi.resetModules();
		const reloaded = await loadDraftModules();

		const restored = reloaded.restoreWizardDraft(
			reloaded.storedWizardDraftSchema.parse(stored),
		);
		const grown = reloaded.withTowerCount(
			reloaded.withNewRange(
				reloaded.withNewRule(
					reloaded.withNewTypology(restored, "Tipologia B", "unit"),
				),
				0,
			),
			restored.towers.length + 1,
		);

		expect(unique(grown.towers)).toBe(true);
		expect(unique(grown.towers.flatMap((tower) => tower.ranges))).toBe(true);
		expect(unique(grown.typologies)).toBe(true);
		expect(unique(grown.rules)).toBe(true);
	});
});

describe("a stored draft", () => {
	test("reads back the ranges, finals as typed, the box without units and the numbering", () => {
		const draft = {
			...draftOf({
				ranges: [
					{ first: "2", last: "10", finals: "a, b" },
					{ first: "11", last: "11", finals: "", noUnits: true },
				],
			}),
			numbering: "letters" as const,
		};

		expect(
			restoreWizardDraft(
				storedWizardDraftSchema.parse(
					JSON.parse(JSON.stringify(storeWizardDraft(draft))),
				),
			),
		).toEqual(draft);
	});

	test("drops a draft of the format before floor ranges whole", () => {
		const draft = JSON.parse(JSON.stringify(draftOf({}))) as {
			towers: Record<string, unknown>[];
		};
		const old = {
			...draft,
			towers: draft.towers.map(({ ranges: _ranges, ...tower }) => ({
				...tower,
				first: "1",
				last: "12",
				perFloor: "4",
			})),
		};

		expect(storedWizardDraftSchema.safeParse(old).success).toBe(false);
	});

	test("drops a draft that kept the project's typologies whole", () => {
		const stored = {
			...storeWizardDraft(draftOf({})),
			typologies: [
				{
					key: "server-type-c",
					name: "Tipologia C",
					rooms: ["Sala"],
					locationType: "unit",
					existing: true,
				},
			],
		};

		expect(storedWizardDraftSchema.safeParse(stored).success).toBe(false);
	});

	test("reads back the typologies of the entrance, the floor hall and the common areas", () => {
		const draft: WizardDraft = {
			...draftOf({
				entranceTypology: "type-hall",
				hallTypology: "server-hall",
			}),
			projectAreas: [
				{ key: "area-1", name: "Salão de festas", typology: "type-hall" },
			],
			towerAreas: [
				{ key: "area-2", name: "Garagem", typology: null, towers: "all" },
			],
			floorAreas: [
				{
					key: "area-1",
					tower: "tower-0",
					floor: { kind: "numbered", number: 3 },
					name: "Lavanderia",
					typology: "server-hall",
				},
			],
			typologies: [
				{
					key: "type-hall",
					name: "Hall social",
					rooms: ["Piso"],
					locationType: "common_area",
				},
			],
		};

		expect(
			restoreWizardDraft(
				storedWizardDraftSchema.parse(
					JSON.parse(JSON.stringify(storeWizardDraft(draft))),
				),
			),
		).toEqual(draft);
	});

	test("drops a draft with a tower without ranges", () => {
		const draft = JSON.parse(JSON.stringify(draftOf({}))) as {
			towers: Record<string, unknown>[];
		};

		expect(
			storedWizardDraftSchema.safeParse({
				...draft,
				towers: draft.towers.map((tower) => ({ ...tower, ranges: [] })),
			}).success,
		).toBe(false);
	});

	test("refuses a tower area that does not name its towers", () => {
		const stored = storeWizardDraft({
			...draftOf({ last: "1" }),
			towerAreas: [
				{
					key: "area-1",
					name: "Salão de festas",
					typology: null,
					towers: "all",
				},
			],
		});
		const [area] = stored.towerAreas;
		if (!area) throw new Error("the stored draft has a tower area");
		const { towers: _towers, ...withoutTowers } = area;

		expect(
			storedWizardDraftSchema.safeParse({
				...stored,
				towerAreas: [withoutTowers],
			}).success,
		).toBe(false);
	});
});
