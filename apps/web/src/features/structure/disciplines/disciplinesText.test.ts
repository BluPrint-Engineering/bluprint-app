import {
	disciplinesFailedText,
	joinWithAnd,
	ownListHelp,
	ownListSentence,
} from "./disciplinesText";

describe("joinWithAnd", () => {
	test.each([
		[["Hidráulica"], "Hidráulica"],
		[["Hidráulica", "Elétrica"], "Hidráulica e Elétrica"],
		[["Hidráulica", "Elétrica", "Pintura"], "Hidráulica, Elétrica e Pintura"],
	])("writes %j as %s", (names, text) => {
		expect(joinWithAnd(names)).toBe(text);
	});
});

describe("disciplinesFailedText", () => {
	test.each([
		["unit", "201", "As disciplinas da 201 não mudaram."],
		["common_area", "Hall", "As disciplinas do Hall não mudaram."],
		["floor", "2º andar", "As disciplinas do 2º andar não mudaram."],
		["tower", "Torre A", "As disciplinas da Torre A não mudaram."],
	] as const)("names a %s", (type, name, start) => {
		expect(disciplinesFailedText({ type, name })).toBe(
			`${start}\nConfira sua conexão e tente de novo.`,
		);
	});
});

describe("ownListSentence", () => {
	test.each([
		["floor", "Esta lista vale só para o andar."],
		["tower", "Esta lista vale só para a torre."],
	] as const)("says in view that a %s has its own list", (type, text) => {
		expect(ownListSentence(type)).toBe(text);
	});

	test("shows nothing in view for a unit or a common area", () => {
		expect(ownListSentence("unit")).toBeUndefined();
		expect(ownListSentence("common_area")).toBeUndefined();
	});
});

describe("ownListHelp", () => {
	test.each([
		[
			"tower",
			"Os andares, unidades e áreas comuns têm suas próprias listas.\nGeral vale em todo local e não entra na lista.",
		],
		[
			"floor",
			"As unidades e áreas comuns têm suas próprias listas.\nGeral vale em todo local e não entra na lista.",
		],
		["unit", "Geral vale em todo local e não entra na lista."],
		["common_area", "Geral vale em todo local e não entra na lista."],
	] as const)("explains a %s's list in its help", (type, text) => {
		expect(ownListHelp(type)).toBe(text);
	});
});
