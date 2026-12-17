import { AddressInfo, connect, createServer, Socket } from "node:net";

const LISTENS_ON = "127.0.0.1";

export type ConnectionFault = "drop" | "reset" | "hold";

export interface TcpStandIn {
	port: number;
	accepted(): number;
	sentToServer(): string;
	close(): Promise<void>;
}

export interface TcpStandInOptions {
	faults?: readonly ConnectionFault[];
	forwardTo?: string;
}

function forward(client: Socket, upstreamUrl: URL): Socket {
	const upstream = connect(
		Number(upstreamUrl.port || 5432),
		upstreamUrl.hostname,
	);
	client.pipe(upstream).pipe(client);
	client.on("error", () => upstream.destroy());
	upstream.on("error", () => client.destroy());
	client.on("close", () => upstream.destroy());
	upstream.on("close", () => client.destroy());
	return upstream;
}

export async function startTcpStandIn(
	options: TcpStandInOptions = {},
): Promise<TcpStandIn> {
	const faults = options.faults ?? [];
	const upstreamUrl = options.forwardTo ? new URL(options.forwardTo) : null;
	const open = new Set<Socket>();
	const forwarded: Buffer[] = [];
	let accepted = 0;

	const server = createServer((socket) => {
		const fault: ConnectionFault | "forward" =
			faults[accepted] ?? (upstreamUrl ? "forward" : "hold");
		accepted += 1;
		open.add(socket);
		socket.on("close", () => open.delete(socket));
		socket.on("error", () => socket.destroy());

		if (fault === "drop") socket.once("data", () => socket.end());
		else if (fault === "reset") socket.resetAndDestroy();
		else if (fault === "forward" && upstreamUrl) {
			socket.on("data", (chunk: Buffer) => forwarded.push(chunk));
			const upstream = forward(socket, upstreamUrl);
			open.add(upstream);
			upstream.on("close", () => open.delete(upstream));
		}
	});

	await new Promise<void>((resolve) => server.listen(0, LISTENS_ON, resolve));

	return {
		port: (server.address() as AddressInfo).port,
		accepted: () => accepted,
		sentToServer: () => Buffer.concat(forwarded).toString("utf8"),
		close: () =>
			new Promise<void>((resolve) => {
				for (const socket of open) socket.destroy();
				server.close(() => resolve());
			}),
	};
}

export async function closedPort(): Promise<number> {
	const server = createServer();
	await new Promise<void>((resolve) => server.listen(0, LISTENS_ON, resolve));
	const { port } = server.address() as AddressInfo;
	await new Promise<void>((resolve) => server.close(() => resolve()));
	return port;
}

export function urlThroughPort(databaseUrl: string, port: number): string {
	const url = new URL(databaseUrl);
	url.hostname = LISTENS_ON;
	url.port = String(port);
	return url.toString();
}
