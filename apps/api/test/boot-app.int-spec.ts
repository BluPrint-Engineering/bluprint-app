import { createServer, Server } from "node:http";
import { AddressInfo } from "node:net";
import { healthResponseSchema } from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { bootApp } from "./boot-app";

const BOOT_TIMEOUT = 30_000;

let app: INestApplication;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = await bootApp(moduleRef);
}, BOOT_TIMEOUT);

afterAll(async () => {
	await app.close();
});

function occupyLoopback(port: number): Promise<Server | null> {
	const intruder = createServer((_req, res) => res.writeHead(404).end());
	return new Promise((resolve, reject) => {
		intruder.once("error", (error: NodeJS.ErrnoException) =>
			error.code === "EADDRINUSE" ? resolve(null) : reject(error),
		);
		intruder.listen(port, "127.0.0.1", () => resolve(intruder));
	});
}

describe("bootApp", () => {
	test("a request reaches the booted app even while another program listens on 127.0.0.1 at its port", async () => {
		const server = app.getHttpServer() as Server;
		const { port } = server.address() as AddressInfo;
		const intruder = await occupyLoopback(port);

		try {
			const res = await request(server).get("/api/health");

			expect(res.status).toBe(200);
			expect(healthResponseSchema.parse(res.body).status).toBe("ok");
		} finally {
			intruder?.close();
		}
	});
});
