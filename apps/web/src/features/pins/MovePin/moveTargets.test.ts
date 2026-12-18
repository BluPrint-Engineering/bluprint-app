import type { Plan } from "@bluprint/shared";
import { describe, expect, it } from "vitest";
import { planFile } from "@/test/planImageLink";
import {
	moveTargetsOf,
	pendingInRevisions,
	previousRevisionsOf,
} from "./moveTargets";

const catalog = [
	{ id: "geral", type: "general" as const },
	{ id: "hidraulica", type: "base" as const },
	{ id: "eletrica", type: "base" as const },
];

function plan(
	id: string,
	disciplineId: string,
	supersededAt: string | null,
	pendingPins = 0,
): Plan {
	return {
		id,
		locationId: "u901",
		disciplineId,
		...planFile(`file-${id}`),
		width: 1600,
		height: 1131,
		name: id,
		uploadedBy: null,
		uploadedAt: "2026-12-01T12:00:00Z",
		supersededAt,
		pendingPins,
	};
}

const plans = [
	plan("geral-2", "geral", null),
	plan("geral-1", "geral", "2026-12-10T12:00:00Z", 3),
	plan("hidraulica-2", "hidraulica", null),
	plan("hidraulica-1", "hidraulica", "2026-12-09T12:00:00Z", 1),
	plan("eletrica-1", "eletrica", null),
];

describe("#494: where a pin can move", () => {
	it("sends a pin on the General plan to the current plan of its discipline only", () => {
		const targets = moveTargetsOf(
			{ planId: "geral-2", disciplineId: "hidraulica" },
			plans,
			catalog,
		);
		expect(targets.map(({ id }) => id)).toEqual(["hidraulica-2"]);
	});

	it("sends a pin on its discipline plan to the current General plan", () => {
		const targets = moveTargetsOf(
			{ planId: "hidraulica-2", disciplineId: "hidraulica" },
			plans,
			catalog,
		);
		expect(targets.map(({ id }) => id)).toEqual(["geral-2"]);
	});

	it("offers no move to a pin of the General discipline on the General plan", () => {
		expect(
			moveTargetsOf(
				{ planId: "geral-2", disciplineId: "geral" },
				plans,
				catalog,
			),
		).toEqual([]);
	});

	it("never offers a previous revision as a destination", () => {
		const targets = moveTargetsOf(
			{ planId: "hidraulica-1", disciplineId: "hidraulica" },
			plans,
			catalog,
		);
		expect(targets.map(({ id }) => id)).toEqual(["geral-2", "hidraulica-2"]);
	});

	it("counts the pending pins of the previous revisions of one discipline", () => {
		const revisions = previousRevisionsOf({ disciplineId: "geral" }, plans);
		expect(revisions.map(({ id }) => id)).toEqual(["geral-1"]);
		expect(pendingInRevisions(revisions)).toBe(3);
	});
});
