import { organizations, people } from "./fixture";
import { countUnits } from "./seed-structure";

const referencia = organizations.find(
	({ name }) => name === "Construtora Referência",
)!;
const { projects } = referencia;

const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);

const projectsOf = (email: string) =>
	projects.filter((project) =>
		project.members.some((member) => member.email === email),
	).length;

describe("the seeded Construtora Referência (#352)", () => {
	test("contracts 6,000 units, reserves 4,042 and leaves 1,958 free", () => {
		const contracted = sum(referencia.licenses);
		const reserved = sum(projects.map((project) => project.reservedUnits));

		expect(referencia.licenses).toEqual([4000, 1500, 500]);
		expect([contracted, reserved, contracted - reserved]).toEqual([
			6000, 4042, 1958,
		]);
	});

	test("has 22 projects with 1,344 units built, two of them delivered", () => {
		expect(projects).toHaveLength(22);
		expect(sum(projects.map((p) => countUnits(p.structure)))).toBe(1344);
		expect(
			projects.filter((p) => p.delivered).map((project) => project.name),
		).toEqual(["Residencial Primavera", "Edifício Solaris"]);
	});

	test("keeps eight blank projects of 300 units for the structure wizard", () => {
		const blank = projects.filter((p) =>
			p.name.startsWith("Teste do assistente"),
		);

		expect(blank.map((p) => p.name)).toEqual(
			[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Teste do assistente ${n}`),
		);
		expect(blank.map((p) => [p.reservedUnits, p.structure])).toEqual(
			Array(8).fill([300, undefined]),
		);
	});

	test("seeds five people, with the three shared logins seeing what their role should", () => {
		const emails = referencia.members.map((member) => member.email);

		expect(emails).toHaveLength(5);
		expect(people.map((person) => person.email)).toEqual(
			expect.arrayContaining(emails),
		);
		expect(
			referencia.members.find((m) => m.email === "principal@referencia.test")
				?.role,
		).toBe("admin");
		expect(projectsOf("gerente@referencia.test")).toBe(6);
		expect(projectsOf("assistente@referencia.test")).toBe(3);
	});

	test("dates every last activity within the past 90 days", () => {
		const oldest = Date.now() - 90 * 24 * 60 * 60 * 1000;

		expect(
			projects.filter((project) => {
				const at = project.lastActivityAt?.getTime();
				return at === undefined || at < oldest || at > Date.now();
			}),
		).toEqual([]);
	});

	test("gives Conta Principal a recent use, newest first", () => {
		const used = projects
			.flatMap((project) =>
				(project.uses ?? []).map((use) => ({ ...use, name: project.name })),
			)
			.sort((a, b) => b.at.getTime() - a.at.getTime());

		expect(used.map((use) => [use.email, use.name])).toEqual(
			[
				"Residencial Mirante",
				"Parque Central",
				"Teste do assistente 1",
				"Edifício Jardim Europa",
			].map((name) => ["principal@referencia.test", name]),
		);
	});
});
