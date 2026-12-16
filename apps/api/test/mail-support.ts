import { createServer, IncomingHttpHeaders } from "node:http";
import { AddressInfo } from "node:net";

const LISTENS_ON = "127.0.0.1";

export interface CapturedRequest {
	method: string | undefined;
	path: string | undefined;
	headers: IncomingHttpHeaders;
	body: unknown;
}

export type StandInReply =
	| {
			status: number;
			body: unknown;
			headers?: Record<string, string>;
			delayMs?: number;
	  }
	| "drop-connection";

export interface StandInServer {
	url: string;
	requests: CapturedRequest[];
	replyWith(reply: StandInReply): void;
	close(): Promise<void>;
}

export async function startStandInServer(): Promise<StandInServer> {
	const requests: CapturedRequest[] = [];
	const timers = new Set<NodeJS.Timeout>();
	let reply: StandInReply = { status: 200, body: {} };

	const server = createServer((request, response) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => chunks.push(chunk));
		request.on("end", () => {
			const raw = Buffer.concat(chunks).toString("utf8");
			requests.push({
				method: request.method,
				path: request.url,
				headers: request.headers,
				body: raw ? (JSON.parse(raw) as unknown) : undefined,
			});
			if (reply === "drop-connection") {
				request.socket.destroy();
				return;
			}
			const { status, body, headers = {}, delayMs = 0 } = reply;
			const timer = setTimeout(() => {
				timers.delete(timer);
				response.writeHead(status, {
					"Content-Type": "application/json",
					...headers,
				});
				response.end(JSON.stringify(body));
			}, delayMs);
			timers.add(timer);
		});
	});

	await new Promise<void>((resolve) => server.listen(0, LISTENS_ON, resolve));
	const { port } = server.address() as AddressInfo;

	return {
		url: `http://${LISTENS_ON}:${port}`,
		requests,
		replyWith(next) {
			reply = next;
		},
		close() {
			timers.forEach((timer) => clearTimeout(timer));
			server.closeAllConnections();
			return new Promise((resolve, reject) =>
				server.close((error) => (error ? reject(error) : resolve())),
			);
		},
	};
}
