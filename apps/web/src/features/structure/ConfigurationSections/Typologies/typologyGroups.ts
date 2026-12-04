import type { TypologyLocationType } from "@bluprint/shared";

export const GROUPS = [
	{
		locationType: "unit",
		title: "Unidades",
		empty: "Nenhuma tipologia de unidade.",
		create: "Nova tipologia",
	},
	{
		locationType: "common_area",
		title: "Áreas comuns",
		empty: "Nenhuma tipologia de área comum.",
		create: "Nova tipologia de área comum",
	},
] as const satisfies readonly {
	locationType: TypologyLocationType;
	title: string;
	empty: string;
	create: string;
}[];

export type Group = (typeof GROUPS)[number];
