import { floor, numberedFloors, tower } from "@/test/structureApi/builders";
import type { extendedDraft } from "./wizardDraftStart";

export const identity = (key: string) => key;

export const withCobertura = () =>
	tower("Torre B", [
		floor("Térreo", [], ["Hall de entrada"]),
		...numberedFloors(1, 3, 2),
		floor("Cobertura", ["401", "402"]),
	]);

export type Extended = ReturnType<typeof extendedDraft>;

export function withTyped(
	draft: Extended,
	typed: { first?: string; last?: string; finals?: string },
): Extended {
	return {
		...draft,
		towers: draft.towers.map((one) => ({
			...one,
			ranges: one.ranges.map((range) => ({
				...range,
				finals: range.finals === "" ? "01, 02" : range.finals,
				...typed,
			})),
		})),
	};
}
