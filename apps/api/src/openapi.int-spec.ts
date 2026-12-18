import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { OpenAPIObject, OperationObject } from "@nestjs/swagger";
import request from "supertest";
import { bootApp } from "../test/boot-app";
import { AppModule } from "./app.module";

const HTTP_METHODS = [
	"get",
	"put",
	"post",
	"delete",
	"options",
	"head",
	"patch",
	"trace",
] as const;

let app: INestApplication;
let server: Server;
let document: OpenAPIObject;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = await bootApp(moduleRef);

	server = app.getHttpServer() as Server;

	const res = await request(server).get("/api/docs/openapi.json");
	document = res.body as OpenAPIObject;
});

afterAll(async () => {
	await app.close();
});

function allOperations(): [string, string, OperationObject][] {
	const operations: [string, string, OperationObject][] = [];
	for (const [path, pathItem] of Object.entries(document.paths)) {
		for (const method of HTTP_METHODS) {
			const operation = pathItem[method];
			if (operation) operations.push([path, method, operation]);
		}
	}
	return operations;
}

interface SchemaNode {
	$ref?: string;
	type?: string;
	nullable?: boolean;
	description?: string;
	minimum?: number;
	required?: string[];
	items?: SchemaNode;
	properties?: Record<string, SchemaNode>;
	content?: Record<string, { schema?: SchemaNode }>;
}

function resolved(node: SchemaNode | undefined): SchemaNode {
	if (node?.$ref === undefined) return node ?? {};
	const name = node.$ref.split("/").at(-1) ?? "";
	return resolved(document.components?.schemas?.[name]);
}

describe("GET /api/docs/openapi.json", () => {
	test("is served without a session", async () => {
		const res = await request(server).get("/api/docs/openapi.json");

		expect(res.status).toBe(200);
	});

	test("every $ref points at a schema the document defines", () => {
		const refs = JSON.stringify(document).match(/"\$ref":"[^"]+"/g) ?? [];
		const dangling = refs
			.map((ref) => ref.slice('"$ref":"#/components/schemas/'.length, -1))
			.filter((name) => !document.components?.schemas?.[name]);

		expect(dangling).toEqual([]);
	});

	test("every error response is problem+json", () => {
		const offenders = allOperations().flatMap(([path, method, operation]) =>
			Object.entries(operation.responses)
				.filter(([status]) => Number(status) >= 400)
				.filter(
					([, response]) =>
						!response ||
						!("content" in response) ||
						!response.content?.["application/problem+json"],
				)
				.map(([status]) => `${method.toUpperCase()} ${path} ${status}`),
		);

		expect(offenders).toEqual([]);
	});

	test("every operation has a summary, a tag, an id and a documented 2xx or redirect response", () => {
		const incomplete = allOperations()
			.filter(
				([, , operation]) =>
					!operation.summary ||
					!operation.operationId ||
					!operation.tags?.length ||
					!Object.keys(operation.responses).some(
						(status) => status.startsWith("2") || status.startsWith("3"),
					),
			)
			.map(([path, method]) => `${method.toUpperCase()} ${path}`);

		expect(incomplete).toEqual([]);
	});

	test("every route outside /api/auth documents at least one error response", () => {
		const undocumented = allOperations()
			.filter(([path]) => !path.startsWith("/api/auth/"))
			.filter(
				([, , operation]) =>
					!Object.keys(operation.responses).some(
						(status) => status.startsWith("4") || status.startsWith("5"),
					),
			)
			.map(([path, method]) => `${method.toUpperCase()} ${path}`);

		expect(undocumented).toEqual([]);
	});

	test("health opts out of the global session requirement", () => {
		expect(document.paths["/api/health"]?.get?.security).toEqual([{}]);
	});

	test("#589: person photos are documented on every response", () => {
		const schema = (path: string, method: "get" | "post") =>
			resolved(
				resolved(document.paths[path]?.[method]?.responses["200"]).content?.[
					"application/json"
				]?.schema,
			);
		const item = (parent: SchemaNode, field: string) =>
			resolved(resolved(parent.properties?.[field]).items);
		const team = schema("/api/projects/{id}/team", "get");
		const cases: [SchemaNode, string][] = [
			[item(schema("/api/organization/people", "get"), "people"), "image"],
			[schema("/api/organization/people/{userId}", "get"), "image"],
			[item(team, "members"), "image"],
			[item(team, "admins"), "image"],
			[
				item(
					schema("/api/organization/team-additions/people", "get"),
					"people",
				),
				"image",
			],
			[item(schema("/api/me/new-projects", "get"), "projects"), "addedByImage"],
			[
				item(schema("/api/me/invitations", "get"), "invitations"),
				"invitedByImage",
			],
			[schema("/api/invitations/lookup", "post"), "invitedByImage"],
			[
				item(schema("/api/projects/{id}/pins/{pinId}/events", "get"), "items"),
				"authorImage",
			],
		];
		for (const [parent, field] of cases) {
			expect(parent.required).toContain(field);
			expect(parent.properties?.[field]).toMatchObject({
				type: "string",
				nullable: true,
			});
			expect(parent.properties?.[field]?.description).toContain(
				"profile photo",
			);
		}
	});

	test("the structure floor documents its stored position", () => {
		const response = document.paths["/api/projects/{id}/structure"]?.get
			?.responses["200"] as SchemaNode | undefined;
		const structure = resolved(
			resolved(response).content?.["application/json"]?.schema,
		);
		const tower = resolved(resolved(structure.properties?.towers).items);
		const floor = resolved(resolved(tower.properties?.floors).items);

		expect(floor.properties?.position).toMatchObject({
			type: "integer",
			minimum: 0,
		});
		expect(floor.required).toContain("position");
	});

	test("documents a plan's uploader as a nullable string on every plan route", () => {
		const successSchema = (
			path: string,
			method: (typeof HTTP_METHODS)[number],
			status: string,
		) =>
			resolved(
				resolved(document.paths[path]?.[method]?.responses[status]).content?.[
					"application/json"
				]?.schema,
			);
		const firstItem = (list: SchemaNode) =>
			resolved(resolved(list.properties?.items).items);

		const plans = [
			firstItem(successSchema("/api/projects/{id}/plans", "post", "201")),
			firstItem(
				successSchema(
					"/api/projects/{id}/locations/{locationId}/plans",
					"get",
					"200",
				),
			),
			successSchema("/api/projects/{id}/plans/{planId}", "patch", "200"),
		];

		for (const plan of plans) {
			expect(plan.properties?.uploadedBy).toMatchObject({
				type: "string",
				nullable: true,
			});
			expect(plan.properties?.uploadedBy?.items).toBeUndefined();
		}
	});

	test("no schema anywhere in the document has a list as its type", () => {
		const typeLists: string[] = [];
		const visit = (node: unknown, pointer: string) => {
			if (Array.isArray(node)) {
				node.forEach((child, index) => visit(child, `${pointer}/${index}`));
				return;
			}
			if (typeof node !== "object" || node === null) return;
			if ("type" in node && Array.isArray(node.type)) typeLists.push(pointer);
			for (const [key, value] of Object.entries(node))
				visit(value, `${pointer}/${key}`);
		};

		visit(document, "#");

		expect(typeLists).toEqual([]);
	});

	test("documents every nullable text field as a nullable string on every route that answers it", () => {
		type Route = [string, (typeof HTTP_METHODS)[number], string];
		const success = ([path, method, status]: Route) =>
			resolved(
				resolved(document.paths[path]?.[method]?.responses[status]).content?.[
					"application/json"
				]?.schema,
			);
		const itself = (schema: SchemaNode) => schema;
		const firstItem = (list: SchemaNode) =>
			resolved(resolved(list.properties?.items).items);
		const delivery = (project: SchemaNode) =>
			resolved(project.properties?.delivery);
		const contractor = "/api/projects/{id}/contractors/{contractorId}";
		const pin = "/api/projects/{id}/pins/{pinId}";
		const groups: {
			fields: string[];
			locate: (schema: SchemaNode) => SchemaNode;
			routes: Route[];
		}[] = [
			{
				fields: ["by"],
				locate: (list) => delivery(firstItem(list)),
				routes: [["/api/projects", "get", "200"]],
			},
			{
				fields: ["by"],
				locate: delivery,
				routes: [
					["/api/projects", "post", "201"],
					["/api/projects/{id}", "get", "200"],
					["/api/projects/{id}", "patch", "200"],
					["/api/projects/{id}/units", "patch", "200"],
					["/api/projects/{id}/delivery", "post", "200"],
				],
			},
			{
				fields: ["deactivatedBy"],
				locate: firstItem,
				routes: [["/api/projects/{id}/contractors", "get", "200"]],
			},
			{
				fields: ["deactivatedBy"],
				locate: itself,
				routes: [
					["/api/projects/{id}/contractors", "post", "201"],
					[contractor, "patch", "200"],
					[`${contractor}/deactivate`, "post", "200"],
					[`${contractor}/reactivate`, "post", "200"],
				],
			},
			{
				fields: ["authorId", "authorName"],
				locate: firstItem,
				routes: [[`${pin}/events`, "get", "200"]],
			},
			{
				fields: ["authorId", "authorName"],
				locate: itself,
				routes: [[`${pin}/comments`, "post", "201"]],
			},
			{
				fields: ["invitedBy"],
				locate: itself,
				routes: [["/api/invitations/lookup", "post", "200"]],
			},
			{
				fields: ["image"],
				locate: itself,
				routes: [["/api/me/profile", "patch", "200"]],
			},
		];

		const misdocumented = groups.flatMap(({ fields, locate, routes }) =>
			routes.flatMap((route) => {
				const parent = locate(success(route));
				return fields
					.filter((field) => {
						const schema = parent.properties?.[field];
						return (
							schema?.type !== "string" ||
							schema.nullable !== true ||
							schema.items !== undefined ||
							!schema.description
						);
					})
					.map((field) => `${route[1].toUpperCase()} ${route[0]} ${field}`);
			}),
		);

		expect(misdocumented).toEqual([]);
	});

	test("documents the organization's people routes with every status they answer below 500", () => {
		const statusesOf = (path: string, method: (typeof HTTP_METHODS)[number]) =>
			Object.keys(document.paths[path]?.[method]?.responses ?? {})
				.filter((status) => Number(status) < 500)
				.sort();

		expect(statusesOf("/api/organization/people", "get")).toEqual([
			"200",
			"401",
			"403",
		]);
		expect(statusesOf("/api/organization/people/{userId}", "get")).toEqual([
			"200",
			"401",
			"403",
			"404",
		]);
		expect(statusesOf("/api/organization/people/{userId}", "patch")).toEqual([
			"200",
			"400",
			"401",
			"403",
			"404",
			"409",
		]);
		expect(statusesOf("/api/organization/people/{userId}", "delete")).toEqual([
			"204",
			"401",
			"403",
			"404",
			"409",
		]);
	});

	test("documents the invitation routes with every status they answer besides 500", () => {
		const statusesOf = (path: string, method: (typeof HTTP_METHODS)[number]) =>
			Object.keys(document.paths[path]?.[method]?.responses ?? {})
				.filter((status) => status !== "500")
				.sort();
		const action = ["200", "400", "401", "403", "404", "409"];

		expect(statusesOf("/api/invitations", "post")).toEqual(action);
		expect(statusesOf("/api/invitations/{id}/resend", "post")).toEqual([
			...action,
			"429",
			"503",
		]);
		expect(statusesOf("/api/invitations/{id}/cancel", "post")).toEqual(action);
		expect(statusesOf("/api/invitations/{id}/undo-cancel", "post")).toEqual(
			action,
		);
		expect(statusesOf("/api/projects/{id}/invitations", "get")).toEqual([
			"200",
			"400",
			"401",
			"403",
			"404",
		]);
		expect(statusesOf("/api/organization/invitations", "get")).toEqual([
			"200",
			"401",
			"403",
			"404",
		]);
	});

	test("documents the invitee's routes with every status they answer besides 500, and opens the link's two routes without a session", () => {
		const statusesOf = (path: string, method: (typeof HTTP_METHODS)[number]) =>
			Object.keys(document.paths[path]?.[method]?.responses ?? {})
				.filter((status) => status !== "500")
				.sort();
		const lookup = document.paths["/api/invitations/lookup"]?.post;
		const signUp = document.paths["/api/invitations/sign-up"]?.post;

		expect(statusesOf("/api/invitations/lookup", "post")).toEqual([
			"200",
			"400",
		]);
		expect(statusesOf("/api/invitations/sign-up", "post")).toEqual([
			"204",
			"400",
			"403",
			"409",
		]);
		expect(statusesOf("/api/invitations/{id}/accept", "post")).toEqual([
			"204",
			"400",
			"401",
			"404",
			"409",
		]);
		expect(statusesOf("/api/invitations/{id}/decline", "post")).toEqual([
			"204",
			"400",
			"401",
			"404",
			"409",
		]);
		expect(statusesOf("/api/me/invitations", "get")).toEqual(["200", "401"]);
		expect([lookup?.security, signUp?.security]).toEqual([[{}], [{}]]);
	});

	test("projects inherits the global session requirement", () => {
		expect(document.paths["/api/projects"]?.get?.security).toBeUndefined();
		expect(document.paths["/api/projects"]?.post?.security).toBeUndefined();
		expect(document.security).toEqual([{ session: [] }]);
	});
});

describe("GET /api/docs", () => {
	test("serves the Swagger UI page", async () => {
		const res = await request(server).get("/api/docs");

		expect(res.status).toBe(200);
		expect(res.type).toBe("text/html");
	});
});

describe("documented /api/auth/* routes", () => {
	test.each([
		["/api/auth/sign-in/email", "post"],
		["/api/auth/get-session", "get"],
		["/api/auth/request-password-reset", "post"],
		["/api/auth/reset-password", "post"],
		["/api/auth/change-password", "post"],
	] as const)("%s still exists on the real app", async (path, method) => {
		const res = await request(server)[method](path).send({});

		expect(res.status).not.toBe(404);
	});
});
