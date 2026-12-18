/** Reads authClient's flat `error.code`, not `ApiError.problem?.code` (ADR 0047). */
export function signInErrorMessage(code: string | undefined): string {
	switch (code) {
		case "INVALID_EMAIL_OR_PASSWORD":
			return "E-mail ou senha incorretos.";
		case "TOO_MANY_REQUESTS":
			return "Muitas tentativas seguidas.\nEspere 1 minuto e tente de novo.";
		default:
			return "Confira sua conexão e tente de novo.";
	}
}
