import { plural } from "../../../plural";
import type { RangeFloors } from "../../draft/floorRanges";

function listed(items: string[]): string {
	const last = items.at(-1) ?? "";
	return items.length < 2 ? last : `${items.slice(0, -1).join(", ")} e ${last}`;
}

export function rangeLine({ first, last, stacks }: RangeFloors): string {
	const floors = last - first + 1;
	return [
		plural(floors * stacks.length, "unidade", "unidades"),
		plural(floors, "andar", "andares"),
		...(stacks.length > 0
			? [
					`${stacks.length === 1 ? "final" : "finais"} ${listed(stacks.map(({ label }) => label))}`,
				]
			: []),
	].join(" · ");
}
