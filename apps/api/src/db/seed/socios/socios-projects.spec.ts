import { PIN_PHOTO_LIMIT } from "@bluprint/shared";
import type { SeedOrganization } from "../fixture";
import { assertReservationsFit } from "../seed-units";
import { countUnits } from "../seed-structure";
import { contractorPool } from "./socios-contractors";
import { LICENSE_UNITS } from "./socios-directory";
import { layouts } from "./socios-layouts";
import { PHOTO_VARIANTS, pinTemplates } from "./socios-pin-catalog";
import { buildPins } from "./socios-pins";
import {
	auroraProject,
	belaVistaProject,
	jardimProject,
	miranteProject,
	sociosProjects,
} from "./socios-projects";
import { locationRefs } from "./socios-refs";

const now = new Date("2026-12-18T15:00:00-03:00");
const DAY_MS = 24 * 60 * 60 * 1000;

describe("the four obras of each sócio's construtora", () => {
	test("reserve 274 of the 3.000 licensed units and leave 2.726 free, as the plan promised", () => {
		const organization: SeedOrganization = {
			name: "Construtora Teste",
			licenses: [LICENSE_UNITS],
			members: [],
			projects: sociosProjects.map((project) => ({
				name: project.name,
				reservedUnits: project.reservedUnits,
				structure: project.structure,
				members: [],
				...(project.delivered && {
					delivered: { by: "x@test", at: now },
				}),
			})),
		};

		expect(() => assertReservationsFit(organization)).not.toThrow();
		expect(
			sociosProjects.reduce((sum, project) => sum + project.reservedUnits, 0),
		).toBe(274);
		expect(LICENSE_UNITS - 274).toBe(2726);
	});

	test.each([
		[auroraProject, 40, 50],
		[miranteProject, 144, 160],
		[jardimProject, 30, 40],
		[belaVistaProject, 24, 24],
	])(
		"%# has the apartments or houses the plan lists",
		(project, unitCount, reserved) => {
			expect(countUnits(project.structure)).toBe(unitCount);
			expect(project.reservedUnits).toBe(reserved);
		},
	);

	test.each(sociosProjects)(
		"$name: every plan and pin refers to a location of its structure",
		(project) => {
			const known = locationRefs(project.structure);
			const referred = [
				...project.plans.flatMap((plan) => plan.at),
				...project.slots.map((slot) => slot.at),
			];

			expect(referred.filter((ref) => !known.has(ref))).toEqual([]);
		},
	);

	test("only Aurora keeps a previous revision, on apartment 101 with one pending pin", () => {
		const pins = buildPins(auroraProject, now);
		const old = pins.filter((pin) => pin.slot.onPreviousRevision);

		expect(sociosProjects.filter((p) => p.previousRevision)).toEqual([
			auroraProject,
		]);
		expect(auroraProject.previousRevision?.at).toBe("Torre única/1º andar/101");
		expect(old).toHaveLength(1);
		expect(old[0]!.status).toBe("pending");
	});
});

describe("the pins of each obra", () => {
	test.each([
		[auroraProject, 30, 10],
		[miranteProject, 12, 4],
		[jardimProject, 8, 3],
		[belaVistaProject, 10, 10],
	])(
		"%# has the plan's count with its completed share",
		(project, total, completed) => {
			const pins = buildPins(project, now);

			expect(pins).toHaveLength(total);
			expect(pins.filter((pin) => pin.status === "completed")).toHaveLength(
				completed,
			);
		},
	);

	test.each(sociosProjects)(
		"$name: each pin sits inside the room it names",
		(project) => {
			for (const pin of buildPins(project, now)) {
				const rect = layouts[pin.slot.layout].rooms[pin.room]!;

				expect(pin.x).toBeGreaterThan(rect.x);
				expect(pin.x).toBeLessThan(rect.x + rect.w);
				expect(pin.y).toBeGreaterThan(rect.y);
				expect(pin.y).toBeLessThan(rect.y + rect.h);
			}
		},
	);

	test.each(sociosProjects)(
		"$name: a discipline plan only holds pins of its discipline, served by their company",
		(project) => {
			const disciplineOf = {
				hidraulica: "Hidráulica",
				eletrica: "Elétrica",
				impermeabilizacao: "Impermeabilização",
			} as const;
			for (const pin of buildPins(project, now)) {
				if (pin.slot.discipline !== "geral") {
					expect(pin.disciplineName).toBe(disciplineOf[pin.slot.discipline]);
				}
				if (pin.contractor) {
					expect(project.contractors).toContain(pin.contractor);
					expect(contractorPool[pin.contractor].disciplines).toContain(
						pin.disciplineName,
					);
				}
			}
		},
	);

	test.each(sociosProjects)(
		"$name: every line falls in the last 30 days, in order, and a delivered obra has no line after delivery",
		(project) => {
			const deliveredAt = project.delivered
				? now.getTime() - project.delivered.daysAgo * DAY_MS
				: now.getTime();
			for (const pin of buildPins(project, now)) {
				const times = [pin.createdAt, ...pin.events.map((e) => e.at)].map((d) =>
					d.getTime(),
				);

				expect(times).toEqual([...times].sort((a, b) => a - b));
				expect(times[0]).toBeGreaterThanOrEqual(now.getTime() - 30 * DAY_MS);
				expect(times.at(-1)).toBeLessThan(deliveredAt);
				expect(pin.updatedAt.getTime()).toBe(times.at(-1));
			}
		},
	);

	test.each(sociosProjects)(
		"$name: completion fields follow the status and the events",
		(project) => {
			for (const pin of buildPins(project, now)) {
				const last = pin.events
					.filter((e) => ["completed", "reopened"].includes(e.type))
					.at(-1);
				if (pin.status === "completed") {
					expect(last?.type).toBe("completed");
					expect(pin.completedAt).toEqual(last!.at);
					expect(pin.completedBy).toBe(last!.author);
				} else {
					expect(last?.type ?? "reopened").toBe("reopened");
					expect(pin.completedAt).toBeNull();
				}
			}
		},
	);

	test("every photo of a pin shows the defect the pin names, and a defect without a photo has none", () => {
		for (const project of sociosProjects) {
			for (const pin of buildPins(project, now)) {
				const template = pinTemplates.find((t) => t.title === pin.title)!;

				for (const photo of pin.photos) {
					expect(photo.replace(/-[23]$/, "")).toBe(template.photo);
				}
				if (!template.photo) expect(pin.photos).toEqual([]);
			}
		}
	});

	test("some of Aurora's pins carry one to three distinct photos, and 10 to 14 carry comments", () => {
		const pins = buildPins(auroraProject, now);
		const withPhotos = pins.filter((pin) => pin.photos.length > 0);

		expect(withPhotos.length).toBeGreaterThanOrEqual(8);
		expect(withPhotos.some((pin) => pin.photos.length === PHOTO_VARIANTS)).toBe(
			true,
		);
		for (const pin of withPhotos) {
			expect(pin.photos.length).toBeLessThanOrEqual(PIN_PHOTO_LIMIT);
			expect(new Set(pin.photos).size).toBe(pin.photos.length);
		}
		const commented = pins.filter((pin) =>
			pin.events.some((e) => e.type === "comment"),
		).length;
		expect(commented).toBeGreaterThanOrEqual(10);
		expect(commented).toBeLessThanOrEqual(14);
	});

	test("Aurora's history shows every kind of automatic line", () => {
		const types = new Set(
			buildPins(auroraProject, now).flatMap((pin) =>
				pin.events.map((e) => e.type),
			),
		);

		expect([...types].sort()).toEqual(
			[
				"comment",
				"completed",
				"contractor_changed",
				"edited",
				"moved",
				"photos_changed",
				"reopened",
			].sort(),
		);
	});
});
