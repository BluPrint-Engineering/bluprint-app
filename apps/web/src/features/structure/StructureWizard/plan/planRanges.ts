import {
	type Numbering,
	type RangeDraft,
	readRange,
} from "../draft/floorRanges";

export function rangeKeysByFloor(
	ranges: RangeDraft[],
	numbering: Numbering,
): Map<number, string> {
	const byFloor = new Map<number, string>();
	for (const range of ranges) {
		const read = readRange(range, numbering);
		if (!read) continue;
		for (let floor = read.first; floor <= read.last; floor++) {
			byFloor.set(floor, range.key);
		}
	}
	return byFloor;
}
