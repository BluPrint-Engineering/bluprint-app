import { describe, expect, test } from "vitest";
import { passwordMessage } from "./passwordMessages";

describe("passwordMessage", () => {
	test.each([
		["PASSWORD_TOO_SHORT", "A senha precisa de pelo menos 8 caracteres."],
		["PASSWORD_TOO_LONG", "A senha pode ter no máximo 64 caracteres."],
		[
			"PASSWORD_TOO_GUESSABLE",
			"Essa senha é fácil de adivinhar.\nEvite senhas comuns, sequências e o seu nome ou e-mail.",
		],
		[
			"PASSWORD_COMPROMISED",
			"Essa senha já apareceu em vazamentos de outros sites.\nEscolha outra.",
		],
	])("gives %s its sentence in Portuguese", (code, sentence) => {
		expect(passwordMessage(code)).toBe(sentence);
	});

	test.each([
		["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"],
		["TOO_MANY_REQUESTS"],
		[undefined],
	])("leaves %s to the screen that called it", (code) => {
		expect(passwordMessage(code)).toBeUndefined();
	});
});
