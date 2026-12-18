import {
	MAX_TYPOLOGIES_PER_REQUEST,
	type TypologyLocationType,
} from "@bluprint/shared";
import {
	convertFinals,
	floorNumber,
	MAX_LETTER_STACKS,
	type Numbering,
	type RangeDraft,
	typedStackSpan,
} from "./floorRanges";
import type { TowerDraft, WizardDraft } from "./wizardDraftFormat";
import { nextRangeKey, nextTowerKey, nextTypologyKey } from "./wizardDraftKeys";
import { newRange, SINGLE_TOWER_NAME } from "./wizardDraftStart";

export function typologyLimitReached(draft: WizardDraft): boolean {
	return draft.typologies.length >= MAX_TYPOLOGIES_PER_REQUEST;
}

export function withNewTypology(
	draft: WizardDraft,
	name: string,
	locationType: TypologyLocationType,
): WizardDraft {
	return {
		...draft,
		typologies: [
			...draft.typologies,
			{ key: nextTypologyKey(), name, rooms: [], locationType },
		],
	};
}

export function withCopiedTypology(
	draft: WizardDraft,
	source: { rooms: readonly string[]; locationType: TypologyLocationType },
	name: string,
): WizardDraft {
	return {
		...draft,
		typologies: [
			...draft.typologies,
			{
				key: nextTypologyKey(),
				name,
				rooms: [...source.rooms],
				locationType: source.locationType,
			},
		],
	};
}

function withoutChosen(selected: string | null, key: string): string | null {
	return selected === key ? null : selected;
}

export function withoutTypology(draft: WizardDraft, key: string): WizardDraft {
	return {
		...draft,
		typologies: draft.typologies.filter((typology) => typology.key !== key),
		rules: draft.rules.filter((rule) => rule.typology !== key),
		towers: draft.towers.map((tower) => ({
			...tower,
			entranceTypology: withoutChosen(tower.entranceTypology, key),
			hallTypology: withoutChosen(tower.hallTypology, key),
		})),
		projectAreas: draft.projectAreas.map((area) => ({
			...area,
			typology: withoutChosen(area.typology, key),
		})),
		towerAreas: draft.towerAreas.map((area) => ({
			...area,
			typology: withoutChosen(area.typology, key),
		})),
		floorAreas: draft.floorAreas.map((area) => ({
			...area,
			typology: withoutChosen(area.typology, key),
		})),
	};
}

export function nextTowerName(previous: string): string {
	const trimmed = previous.trim();
	const letter = /^(.*\s)?([A-Z])$/.exec(trimmed);
	if (letter) {
		const prefix = letter[1] ?? "";
		const char = letter[2] ?? "A";
		return char === "Z"
			? `${prefix}AA`
			: `${prefix}${String.fromCharCode(char.charCodeAt(0) + 1)}`;
	}
	const number = /^(.*\s)?(\d+)$/.exec(trimmed);
	if (number) return `${number[1] ?? ""}${Number(number[2]) + 1}`;
	return "";
}

export function withTowerCount(draft: WizardDraft, count: number): WizardDraft {
	const target = Math.max(1, count);
	if (target <= draft.towers.length) {
		const towers = draft.towers.slice(0, target);
		const kept = new Set(towers.map((tower) => tower.key));
		return {
			...draft,
			towers,
			floorAreas: draft.floorAreas.filter((area) => kept.has(area.tower)),
			towerAreas: draft.towerAreas.map((area) =>
				area.towers === "all"
					? area
					: {
							...area,
							towers: area.towers.filter((key) => kept.has(key)),
						},
			),
		};
	}
	const towers = [...draft.towers];
	while (towers.length < target) {
		const previous = towers[towers.length - 1] as TowerDraft;
		towers.push({
			...previous,
			key: nextTowerKey(),
			name: nextTowerName(previous.name),
			ranges: previous.ranges.map((range) => ({
				...range,
				key: nextRangeKey(),
			})),
			hall: false,
			hallTypology: null,
		});
	}
	return { ...draft, towers };
}

export function withTower(
	draft: WizardDraft,
	index: number,
	update: (tower: TowerDraft) => TowerDraft,
): WizardDraft {
	return {
		...draft,
		towers: draft.towers.map((tower, at) =>
			at === index ? update(tower) : tower,
		),
	};
}

export function withNewRange(draft: WizardDraft, tower: number): WizardDraft {
	return withTower(draft, tower, (current) => {
		const last = floorNumber(current.ranges.at(-1)?.last ?? "");
		return {
			...current,
			ranges: [
				...current.ranges,
				newRange(last === undefined ? "" : String(last + 1)),
			],
		};
	});
}

export function withoutRange(
	draft: WizardDraft,
	tower: number,
	key: string,
): WizardDraft {
	return withTower(draft, tower, (current) => ({
		...current,
		ranges: current.ranges.filter((range) => range.key !== key),
	}));
}

export function withRange(
	draft: WizardDraft,
	tower: number,
	key: string,
	patch: Partial<Omit<RangeDraft, "key">>,
): WizardDraft {
	return withTower(draft, tower, (current) => ({
		...current,
		ranges: current.ranges.map((range) =>
			range.key === key ? { ...range, ...patch } : range,
		),
	}));
}

export function towerLabel(draft: WizardDraft, index: number): string {
	return draft.towers.length > 1
		? (draft.towers[index]?.name.trim() ?? "")
		: SINGLE_TOWER_NAME;
}

export type NumberingChange =
	| { draft: WizardDraft; refusal?: undefined }
	| { draft?: undefined; refusal: string };

export function withNumbering(
	draft: WizardDraft,
	numbering: Numbering,
): NumberingChange {
	if (numbering === draft.numbering) return { draft };
	if (numbering === "letters") {
		for (const [index, tower] of draft.towers.entries()) {
			for (const [at, range] of tower.ranges.entries()) {
				const span = typedStackSpan(range, draft.numbering);
				if (!span) continue;
				const named = `A faixa ${at + 1} da ${towerLabel(draft, index)}`;
				const limit = `Com letras, o máximo é ${MAX_LETTER_STACKS}, de A a Z.`;
				if (span.count > MAX_LETTER_STACKS) {
					return { refusal: `${named} tem ${span.count} finais.\n${limit}` };
				}
				if (span.highest > MAX_LETTER_STACKS) {
					return {
						refusal: `${named} vai até o final ${span.highest}.\n${limit}`,
					};
				}
			}
		}
	}
	return {
		draft: {
			...draft,
			numbering,
			towers: draft.towers.map((tower) => ({
				...tower,
				ranges: tower.ranges.map((range) => ({
					...range,
					finals: convertFinals(range.finals, draft.numbering, numbering),
				})),
			})),
		},
	};
}
