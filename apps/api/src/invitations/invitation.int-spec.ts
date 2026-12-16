import { createHash, randomBytes, randomUUID } from "node:crypto";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq, inArray } from "drizzle-orm";
import { bootApp } from "../../test/boot-app";
import { AppModule } from "../app.module";
import { DATABASE, Database } from "../db/database.module";
import {
	invitation,
	invitationProject,
	organization,
	project,
	user,
} from "../db/schema";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

let app: INestApplication;
let db: Database;

const inviterId = `test-user-${randomUUID()}`;
const organizationIds: string[] = [];

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = await bootApp(moduleRef);

	db = app.get<Database>(DATABASE);
	await db.insert(user).values({
		id: inviterId,
		name: "Rafael Souza",
		email: `${randomUUID()}@example.com`,
	});
});

afterAll(async () => {
	try {
		await db
			.delete(organization)
			.where(inArray(organization.id, organizationIds));
		await db.delete(user).where(eq(user.id, inviterId));
	} finally {
		await app.close();
	}
});

async function newOrganization(name: string): Promise<string> {
	const [created] = await db
		.insert(organization)
		.values({ name })
		.returning({ id: organization.id });
	organizationIds.push(created!.id);
	return created!.id;
}

async function newProject(organizationId: string, name: string) {
	const [created] = await db
		.insert(project)
		.values({ organizationId, name })
		.returning({ id: project.id });
	return created!.id;
}

const newEmail = () => `convidada-${randomUUID()}@example.com`;

function pendingInvitation(organizationId: string, email: string) {
	const now = new Date();
	return {
		organizationId,
		email,
		role: "assistant" as const,
		invitedBy: inviterId,
		tokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"),
		expiresAt: new Date(now.getTime() + SEVEN_DAYS_MS),
		status: "pending" as const,
		sendStartedAt: now,
	};
}

async function invite(organizationId: string, email: string) {
	const [created] = await db
		.insert(invitation)
		.values(pendingInvitation(organizationId, email))
		.returning({ id: invitation.id });
	return created!.id;
}

async function addProjects(invitationId: string, projectIds: string[]) {
	await db.insert(invitationProject).values(
		projectIds.map((projectId) => ({
			invitationId,
			projectId,
			role: "assistant" as const,
			invitedBy: inviterId,
		})),
	);
}

const invitationsOf = (email: string) =>
	db
		.select({
			id: invitation.id,
			organizationId: invitation.organizationId,
			status: invitation.status,
		})
		.from(invitation)
		.where(eq(invitation.email, email))
		.orderBy(invitation.id);

const projectsOf = (invitationId: string) =>
	db
		.select({ projectId: invitationProject.projectId })
		.from(invitationProject)
		.where(eq(invitationProject.invitationId, invitationId));

describe("one pending invitation per email in each organization", () => {
	test("refuses a second pending invitation for the same email in the same organization", async () => {
		const organizationId = await newOrganization("Construtora Aurora");
		const email = newEmail();
		await invite(organizationId, email);

		await expect(
			db.insert(invitation).values(pendingInvitation(organizationId, email)),
		).rejects.toMatchObject({
			cause: {
				code: "23505",
				constraint: "invitation_organization_id_email_pending_uidx",
			},
		});
	});

	test("accepts a new pending invitation once the earlier one is cancelled", async () => {
		const organizationId = await newOrganization("Construtora Aurora");
		const email = newEmail();
		const first = await invite(organizationId, email);
		await db
			.update(invitation)
			.set({ status: "cancelled", cancelledBy: inviterId })
			.where(eq(invitation.id, first));

		const second = await invite(organizationId, email);

		expect(await invitationsOf(email)).toEqual([
			{ id: first, organizationId, status: "cancelled" },
			{ id: second, organizationId, status: "pending" },
		]);
	});

	test("accepts a pending invitation for the same email in another organization", async () => {
		const aurora = await newOrganization("Construtora Aurora");
		const horizonte = await newOrganization("Construtora Horizonte");
		const email = newEmail();
		const first = await invite(aurora, email);

		const second = await invite(horizonte, email);

		expect(await invitationsOf(email)).toEqual([
			{ id: first, organizationId: aurora, status: "pending" },
			{ id: second, organizationId: horizonte, status: "pending" },
		]);
	});
});

describe("deleting what an invitation points to", () => {
	test("deleting the organization deletes its invitations and their projects", async () => {
		const organizationId = await newOrganization("Construtora Aurora");
		const projectId = await newProject(organizationId, "Residencial Aurora");
		const email = newEmail();
		const invitationId = await invite(organizationId, email);
		await addProjects(invitationId, [projectId]);

		await db.delete(organization).where(eq(organization.id, organizationId));

		expect(await invitationsOf(email)).toEqual([]);
		expect(await projectsOf(invitationId)).toEqual([]);
	});

	test("deleting a project takes it out of the invitation and keeps the invitation", async () => {
		const organizationId = await newOrganization("Construtora Aurora");
		const aurora = await newProject(organizationId, "Residencial Aurora");
		const jardins = await newProject(organizationId, "Edifício Jardins");
		const email = newEmail();
		const invitationId = await invite(organizationId, email);
		await addProjects(invitationId, [aurora, jardins]);

		await db.delete(project).where(eq(project.id, aurora));

		expect(await invitationsOf(email)).toEqual([
			{ id: invitationId, organizationId, status: "pending" },
		]);
		expect(await projectsOf(invitationId)).toEqual([{ projectId: jardins }]);
	});
});
