import { eq } from "drizzle-orm";
import {
	actOk,
	invitationRow,
	invite,
	mailTo,
	newEmail,
	projectRowsOf,
	useInvitationWorld,
} from "../../test/invitations-support";
import { createProject, link } from "../../test/project-team-support";
import { project } from "../db/schema";

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	dora: { name: "Dora Alves", seat: "manager" },
});

let aurora: string;
let lagoSul: string;

const live = (
	projectId: string,
	role: "manager" | "assistant",
	invitedBy: string,
) => ({ projectId, role, invitedBy, cancelledAt: null });

beforeAll(async () => {
	const { ana, carla, dora } = world.people;
	aurora = await createProject(ana);
	lagoSul = await createProject(ana);
	await world.db
		.update(project)
		.set({ name: "Edifício Lago Sul" })
		.where(eq(project.id, lagoSul));
	await link(world.db, aurora, [[carla, "manager"]]);
	await link(world.db, lagoSul, [[dora, "manager"]]);
});

describe("merging into a pending invitation", () => {
	test("two managers invite the same e-mail: each project keeps its owner, and one cancelling leaves the other's project", async () => {
		const { carla, dora } = world.people;
		const email = newEmail();
		const first = await invite(carla, email, "assistant", [aurora]);

		const second = await invite(dora, email, "assistant", [lagoSul]);

		expect(second).toMatchObject({
			outcome: "merged",
			invitationId: first.invitationId,
			sent: true,
		});
		const id = first.invitationId!;
		expect(await projectRowsOf(world.db, id)).toEqual(
			[
				live(aurora, "assistant", carla.userId),
				live(lagoSul, "assistant", dora.userId),
			].sort((a, b) => (a.projectId < b.projectId ? -1 : 1)),
		);

		const after = await actOk(carla, id, "cancel");

		expect(after.status).toBe("pending");
		expect(after.projects.map(({ projectId }) => projectId)).toEqual([lagoSul]);
	});

	test("the merged e-mail is signed by whoever merged last and lists every project of the invitation", async () => {
		const email = newEmail();
		await invite(world.people.carla, email, "assistant", [aurora]);

		const { invitationId } = await invite(
			world.people.dora,
			email,
			"assistant",
			[lagoSul],
		);

		const [, merged] = mailTo(world, email);
		expect(merged!.subject).toMatch(/^Dora Alves convidou você para a /);
		expect(merged!.text).toContain(
			"Obras: Edifício Lago Sul, Residencial Aurora",
		);
		expect((await invitationRow(world.db, invitationId!)).invitedBy).toBe(
			world.people.dora.userId,
		);
	});

	test("a merge sends a new link, renews the expiry and counts one more send", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);
		const before = await invitationRow(world.db, invitationId!);

		await invite(world.people.dora, email, "assistant", [lagoSul]);

		const after = await invitationRow(world.db, invitationId!);
		expect(after.tokenHash).not.toBe(before.tokenHash);
		expect(after.sendCount).toBe(2);
		expect(after.sendStartedAt.getTime()).toBeGreaterThan(
			before.sendStartedAt.getTime(),
		);
		expect(after.expiresAt.getTime() - after.sendStartedAt.getTime()).toBe(
			7 * 24 * 60 * 60 * 1000,
		);
		expect(
			mailTo(world, email).map(({ idempotencyKey }) => idempotencyKey),
		).toEqual([`invitation/${invitationId}/1`, `invitation/${invitationId}/2`]);
	});

	test("the invitation's role is the highest one asked, while each project keeps the role asked for it", async () => {
		const email = newEmail();
		const { invitationId } = await invite(world.people.ana, email, "manager", [
			aurora,
		]);

		await invite(world.people.dora, email, "assistant", [lagoSul]);

		expect((await invitationRow(world.db, invitationId!)).role).toBe("manager");
		expect(
			(await projectRowsOf(world.db, invitationId!)).find(
				({ projectId }) => projectId === lagoSul,
			),
		).toEqual(live(lagoSul, "assistant", world.people.dora.userId));
	});
});

describe("general invitations", () => {
	test("the admin invites with no project, a manager merges a project and cancels it, and the invitation stays pending", async () => {
		const email = newEmail();
		const { invitationId } = await invite(world.people.ana, email, "assistant");
		await invite(world.people.carla, email, "assistant", [aurora]);

		const after = await actOk(world.people.carla, invitationId!, "cancel");

		expect(after).toMatchObject({ status: "pending", projects: [] });
		expect((await invitationRow(world.db, invitationId!)).standalone).toBe(
			true,
		);
	});

	test("a manager invites with a project, the admin merges with no project, the manager cancels the project, and the invitation stays pending", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);
		expect((await invitationRow(world.db, invitationId!)).standalone).toBe(
			false,
		);

		await invite(world.people.ana, email, "assistant");
		const after = await actOk(world.people.carla, invitationId!, "cancel");

		expect(after).toMatchObject({ status: "pending", projects: [] });
		expect((await invitationRow(world.db, invitationId!)).standalone).toBe(
			true,
		);
	});
});

describe("admin invitations", () => {
	test("an invitation raised to admin loses its projects and becomes standalone", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);

		const raised = await invite(world.people.ana, email, "admin", [lagoSul]);

		expect(raised.outcome).toBe("merged");
		expect(await invitationRow(world.db, invitationId!)).toMatchObject({
			role: "admin",
			standalone: true,
		});
		expect(await projectRowsOf(world.db, invitationId!)).toEqual([]);
		expect(mailTo(world, email)[1]!.text).toContain(
			"Papel: Admin\nObras: Todas as obras",
		);
	});

	test("a request with a project for a pending admin invitation answers merged, keeps no project and renews the link", async () => {
		const email = newEmail();
		const { invitationId } = await invite(world.people.ana, email, "admin");
		const before = await invitationRow(world.db, invitationId!);

		const merged = await invite(world.people.carla, email, "assistant", [
			aurora,
		]);

		expect(merged).toMatchObject({
			outcome: "merged",
			invitationId,
			sent: true,
		});
		const after = await invitationRow(world.db, invitationId!);
		expect(after).toMatchObject({ role: "admin", sendCount: 2 });
		expect(after.tokenHash).not.toBe(before.tokenHash);
		expect(await projectRowsOf(world.db, invitationId!)).toEqual([]);
	});
});

describe("asking again for a project already on the invitation", () => {
	test("the admin changes its role and becomes the one who put it", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);

		await invite(world.people.ana, email, "manager", [aurora]);

		expect(await projectRowsOf(world.db, invitationId!)).toEqual([
			live(aurora, "manager", world.people.ana.userId),
		]);
		expect((await invitationRow(world.db, invitationId!)).role).toBe("manager");
	});

	test("a manager changes nothing on it", async () => {
		const email = newEmail();
		const { invitationId } = await invite(world.people.ana, email, "manager", [
			aurora,
		]);

		await invite(world.people.carla, email, "assistant", [aurora]);

		expect(await projectRowsOf(world.db, invitationId!)).toEqual([
			live(aurora, "manager", world.people.ana.userId),
		]);
		expect((await invitationRow(world.db, invitationId!)).role).toBe("manager");
	});
});
