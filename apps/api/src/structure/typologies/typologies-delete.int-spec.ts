import {
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	TYPOLOGY_IN_USE,
	TYPOLOGY_NOT_FOUND,
	typologyListSchema,
} from "@bluprint/shared";
import {
	admin,
	manager,
	assistant,
	outsider,
	World,
	world,
	path,
	typeOf,
	problemOf,
	useTypologiesWorld,
} from "../../../test/typologies-support";

useTypologiesWorld();

describe("DELETE /api/projects/:id/typologies/:typologyId", () => {
	const remove = (w: World, typologyId: string, as = manager) =>
		as.agent.delete(path(w, `typologies/${typologyId}`));

	it("deletes a typology that no unit follows and answers the ones left", async () => {
		const w = await world();

		const res = await remove(w, w.spare);

		expect(res.status).toBe(200);
		expect(
			typologyListSchema.parse(res.body).typologies.map(({ name }) => name),
		).toEqual(["Tipologia A", "Tipologia B"]);
	});

	it("answers 409 TYPOLOGY_IN_USE for a typology with units and keeps it", async () => {
		const w = await world();

		const res = await remove(w, w.typeA);

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(TYPOLOGY_IN_USE);
		expect((await typeOf(w, w.typeA)).locationCount).toBe(3);
	});

	it("answers 404 TYPOLOGY_NOT_FOUND for a typology that is gone or belongs to another project", async () => {
		const w = await world();
		const other = await world();
		await remove(w, w.spare);

		const gone = await remove(w, w.spare);
		const elsewhere = await remove(w, other.spare);

		expect(problemOf(gone).code).toBe(TYPOLOGY_NOT_FOUND);
		expect(elsewhere.status).toBe(404);
		expect(problemOf(elsewhere).code).toBe(TYPOLOGY_NOT_FOUND);
	});

	it("lets the assistant delete, and answers 404 PROJECT_NOT_FOUND to who cannot see the project and 409 PROJECT_DELIVERED for a delivered one", async () => {
		const w = await world();
		const closed = await world("delivered");

		const hidden = await remove(w, w.spare, outsider);
		const shut = await remove(closed, closed.spare, admin);
		const allowed = await remove(w, w.spare, assistant);

		expect(hidden.status).toBe(404);
		expect(problemOf(hidden).code).toBe(PROJECT_NOT_FOUND);
		expect(shut.status).toBe(409);
		expect(problemOf(shut).code).toBe(PROJECT_DELIVERED);
		expect(allowed.status).toBe(200);
	});
});
