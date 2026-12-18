import {
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	PASSWORD_TOO_GUESSABLE_CODE,
} from "@bluprint/shared";

export const PASSWORD_TOO_SHORT_MESSAGE = `A senha precisa de pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`;

export const PASSWORD_TOO_LONG_MESSAGE = `A senha pode ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`;

export const PASSWORD_TOO_GUESSABLE_MESSAGE =
	"Essa senha é fácil de adivinhar.\nEvite senhas comuns, sequências e o seu nome ou e-mail.";

export const PASSWORD_COMPROMISED_MESSAGE =
	"Essa senha já apareceu em vazamentos de outros sites.\nEscolha outra.";

export function passwordMessage(code: string | undefined): string | undefined {
	switch (code) {
		case "PASSWORD_TOO_SHORT":
			return PASSWORD_TOO_SHORT_MESSAGE;
		case "PASSWORD_TOO_LONG":
			return PASSWORD_TOO_LONG_MESSAGE;
		case PASSWORD_TOO_GUESSABLE_CODE:
			return PASSWORD_TOO_GUESSABLE_MESSAGE;
		case "PASSWORD_COMPROMISED":
			return PASSWORD_COMPROMISED_MESSAGE;
		default:
			return undefined;
	}
}
