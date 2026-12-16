import { MailFailureReason, MailSendError } from "../mail-message";

export const SEND_TIMEOUT_MS = 10_000;

export interface JsonReply {
	status: number;
	body: unknown;
}

function describe(error: unknown): string {
	if (!(error instanceof Error)) return String(error);
	const cause = error.cause instanceof Error ? `: ${error.cause.message}` : "";
	return `${error.name}${cause}`;
}

function parseJson(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return undefined;
	}
}

export async function postJson(
	service: string,
	url: string,
	headers: Record<string, string>,
	payload: unknown,
	timeoutMs: number,
): Promise<JsonReply> {
	try {
		const response = await fetch(url, {
			method: "POST",
			headers: { "Content-Type": "application/json", ...headers },
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(timeoutMs),
		});
		return { status: response.status, body: parseJson(await response.text()) };
	} catch (error) {
		throw new MailSendError(
			"unavailable",
			`${service} could not be reached (${describe(error)})`,
			{ cause: error },
		);
	}
}

export function reasonForStatus(status: number): MailFailureReason {
	return status >= 400 && status < 500 && status !== 429
		? "rejected"
		: "unavailable";
}

export function isSuccess(status: number): boolean {
	return status >= 200 && status < 300;
}
