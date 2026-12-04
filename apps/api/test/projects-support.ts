import { Server } from "node:http";
import { projectListSchema } from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { bootApp } from "./boot-app";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import {
	member,
	organization,
	project,
	projectMember,
	user,
} from "../src/db/schema";
import { organizationOf, signUp } from "./auth-support";

export const PROJECTS = "/api/projects";

export let app: INestApplication;
export let server: Server;
export let db: Database;

export let admin: { userId: string; agent: ReturnType<typeof request.agent> };
export let linked: { userId: string; agent: ReturnType<typeof request.agent> };
export let unlinked: {
	userId: string;
	agent: ReturnType<typeof request.agent>;
};
export let outsider: {
	userId: string;
	agent: ReturnType<typeof request.agent>;
};
export let paginated: {
	userId: string;
	agent: ReturnType<typeof request.agent>;
};

export let projectOne: string;
export let projectTwo: string;
export let projectThree: string;
export let paginatedIds: string[];
export let paginatedIdsByName: string[];
export let paginatedIdsByActivity: string[];

export const NAMES_ALPHABETICAL = [
	"Ágata Residencial",
	"Alameda Santos",
	"Bloco C",
	"Casa Moinhos",
	"casa Verde",
	"Edifício Aurora",
	"Edificio Brisa",
	"Élan Office",
	"Estação Norte",
	"Galpão Sul",
	"Obra Duplicada",
	"Obra Duplicada",
	"Obra Duplicada",
	...Array.from({ length: 11 }, (_, i) => `Residencial ${i + 14}`),
	"Torre Ipê",
	"Última Etapa",
];

export async function page(query: string) {
	const res = await paginated.agent.get(`${PROJECTS}?${query}`);
	expect(res.status).toBe(200);
	return projectListSchema.parse(res.body);
}

export function useProjectsWorld({ catalog }: { catalog: boolean }) {
	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();

		app = await bootApp(moduleRef);

		server = app.getHttpServer() as Server;
		db = app.get<Database>(DATABASE);

		admin = await signUp(server, "Admin da Construtora");
		linked = await signUp(server, "Gerente Vinculada");
		unlinked = await signUp(server, "Gerente Sem Vínculo");
		outsider = await signUp(server, "Pessoa de Outra Construtora");
		paginated = await signUp(server, "Admin com Muitas Obras");

		const organizationId = await organizationOf(db, admin.userId);

		const created = await db
			.insert(project)
			.values([
				{ organizationId, name: "Casa Moinhos", reservedUnits: 40 },
				{ organizationId, name: "Torre Ipê" },
				{ organizationId, name: "Galpão Sul" },
			])
			.returning({ id: project.id });
		projectOne = created[0]!.id;
		projectTwo = created[1]!.id;
		projectThree = created[2]!.id;

		for (const { userId } of [linked, unlinked]) {
			await db
				.delete(organization)
				.where(eq(organization.id, await organizationOf(db, userId)));
		}

		await db.insert(member).values({
			organizationId,
			userId: linked.userId,
			role: "assistant",
		});
		await db.insert(projectMember).values([
			{ projectId: projectOne, userId: linked.userId, role: "manager" },
			{ projectId: projectTwo, userId: linked.userId, role: "assistant" },
		]);

		await db.insert(member).values({
			organizationId,
			userId: unlinked.userId,
			role: "manager",
		});

		await db.insert(projectMember).values({
			projectId: projectOne,
			userId: admin.userId,
			role: "manager",
		});

		const paginatedOrganization = await organizationOf(db, paginated.userId);
		if (!catalog) {
			await db.insert(project).values({
				organizationId: paginatedOrganization,
				name: "Obra Sem Gerente",
			});
			return;
		}
		const base = Date.UTC(2026, 0, 1);
		const rows = await db
			.insert(project)
			.values(
				Array.from({ length: 26 }, (_, i) => ({
					organizationId: paginatedOrganization,
					name: NAMES_ALPHABETICAL[(i * 7) % 26]!,
					createdAt: new Date(base + Math.floor(i / 2) * 60_000),
					lastActivityAt: new Date(base + Math.floor((25 - i) / 2) * 60_000),
				})),
			)
			.returning({
				id: project.id,
				name: project.name,
				createdAt: project.createdAt,
				lastActivityAt: project.lastActivityAt,
			});
		paginatedIds = rows
			.toSorted(
				(a, b) =>
					b.createdAt.getTime() - a.createdAt.getTime() ||
					(a.id < b.id ? 1 : -1),
			)
			.map((row) => row.id);
		paginatedIdsByActivity = rows
			.toSorted(
				(a, b) =>
					b.lastActivityAt.getTime() - a.lastActivityAt.getTime() ||
					(a.id < b.id ? 1 : -1),
			)
			.map((row) => row.id);
		paginatedIdsByName = rows
			.toSorted(
				(a, b) =>
					NAMES_ALPHABETICAL.indexOf(a.name) -
						NAMES_ALPHABETICAL.indexOf(b.name) || (a.id < b.id ? -1 : 1),
			)
			.map((row) => row.id);
	});

	afterAll(async () => {
		for (const { userId } of [admin, linked, unlinked, outsider, paginated]) {
			await db.delete(user).where(eq(user.id, userId));
		}
		await app.close();
	});
}
