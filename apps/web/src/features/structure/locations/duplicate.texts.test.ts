import { describe, expect, test } from "vitest";
import { plain } from "./duplicateFixtures";
import {
	copiedUnitsTakenText,
	duplicatedToast,
	duplicateGoneText,
	duplicateMenuLabel,
	duplicateTitle,
	duplicateTooLargeText,
} from "./duplicateText";

describe("duplicate texts", () => {
	test("names the menu item and the dialog after the kind", () => {
		expect(duplicateMenuLabel("tower")).toBe("Duplicar torre");
		expect(duplicateMenuLabel("floor")).toBe("Duplicar andar");
		expect(duplicateMenuLabel("unit")).toBe("Duplicar unidade");
		expect(duplicateTitle("tower", "Torre A")).toBe("Duplicar a Torre A");
		expect(duplicateTitle("tower", "Bloco 1")).toBe("Duplicar a torre Bloco 1");
		expect(duplicateTitle("floor", "9º andar")).toBe("Duplicar o 9º andar");
		expect(duplicateTitle("floor", "Cobertura")).toBe(
			"Duplicar o andar Cobertura",
		);
		expect(duplicateTitle("unit", "903")).toBe("Duplicar a unidade 903");
	});

	test("confirms the copy by its kind", () => {
		expect(duplicatedToast("floor", "13º andar")).toBe("13º andar criado.");
		expect(duplicatedToast("floor", "Cobertura")).toBe(
			"Andar Cobertura criado.",
		);
		expect(duplicatedToast("tower", "Torre C")).toBe("Torre C criada.");
		expect(duplicatedToast("unit", "905")).toBe("Unidade 905 criada.");
	});

	test("asks for another floor number when copied units are taken", () => {
		expect(copiedUnitsTakenText(["1401"], true)).toBe(
			"Já existe a unidade “1401” nesta torre.\nTroque o número do andar e tente de novo.",
		);
		expect(copiedUnitsTakenText(["1401", "1402"], true, "Torre A")).toBe(
			"Já existem as unidades “1401” e “1402” na Torre A.\nTroque o número do andar e tente de novo.",
		);
	});

	test("says the location to copy was removed, by its kind", () => {
		expect(duplicateGoneText("unit", "903")).toBe(
			"A unidade 903 foi excluída e não pode mais ser duplicada.\nFeche para ver a estrutura atualizada.",
		);
		expect(duplicateGoneText("floor", "9º andar")).toBe(
			"O 9º andar foi excluído e não pode mais ser duplicado.\nFeche para ver a estrutura atualizada.",
		);
		expect(duplicateGoneText("floor", "Cobertura")).toBe(
			"O andar Cobertura foi excluído e não pode mais ser duplicado.\nFeche para ver a estrutura atualizada.",
		);
		expect(duplicateGoneText("tower", "Torre A")).toBe(
			"A Torre A foi excluída e não pode mais ser duplicada.\nFeche para ver a estrutura atualizada.",
		);
		expect(duplicateGoneText("tower", "Bloco 1")).toBe(
			"A torre Bloco 1 foi excluída e não pode mais ser duplicada.\nFeche para ver a estrutura atualizada.",
		);
	});

	test("says a copy past the locations per request limit is too large", () => {
		expect(plain(duplicateTooLargeText(5112))).toBe(
			"Esta cópia tem 5.112 locais e o limite é 5.000 por vez.\nDuplique os andares um a um.",
		);
	});

	test("asks to try again when copy names were just taken", () => {
		expect(copiedUnitsTakenText(["Loja 1 cópia 1"], false)).toBe(
			"A unidade “Loja 1 cópia 1” acabou de ser criada nesta torre.\nTente de novo para usar o próximo número de cópia.",
		);
		expect(
			copiedUnitsTakenText(["Loja 1 cópia 1", "Loja 2 cópia 1"], false),
		).toBe(
			"As unidades “Loja 1 cópia 1” e “Loja 2 cópia 1” acabaram de ser criadas nesta torre.\nTente de novo para usar o próximo número de cópia.",
		);
	});
});
