import { draftOf } from "../draft/wizardDraftFixtures";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import { buildPlan } from "../plan/buildPlan";
import { locationCheck } from "./locationCheck";

const draft = {
	...draftOf(
		{
			ranges: [
				{ first: "2", last: "3", finals: "01" },
				{ first: "12", last: "12", finals: "01" },
				{ first: "17", last: "17", noUnits: true },
			],
			ground: true,
			hall: true,
			hallTypology: "hall",
			entranceTypology: "hall",
		},
		{ first: "1", last: "1", finals: "01", ground: false, hall: false },
	),
	typologies: [
		{
			key: "a",
			name: "Tipologia A",
			rooms: ["Sala", "Cozinha"],
			locationType: "unit" as const,
		},
		{
			key: "hall",
			name: "Hall padrão",
			rooms: ["Recepção"],
			locationType: "common_area" as const,
		},
	],
	rules: [
		{
			key: "r1",
			towers: ["tower-0"],
			finals: "all" as const,
			fromFloor: null,
			toFloor: null,
			typology: "a",
		},
	],
	projectAreas: [{ key: "garage", name: "Garagem", typology: null }],
	towerAreas: [
		{
			key: "party",
			name: "Salão de festas",
			typology: null,
			towers: "all" as const,
		},
	],
	floorAreas: [
		{
			key: "terrace",
			tower: "tower-0",
			floor: { kind: "numbered", number: 17 },
			name: "Terraço",
			typology: null,
		},
	],
} satisfies WizardDraft;
const plan = buildPlan(draft, (key) => key);
const disciplines = [
	{ id: "h", name: "Hidráulica" },
	{ id: "e", name: "Elétrica" },
	{ id: "p", name: "Pintura" },
];
const check = (address: string) =>
	locationCheck({
		address,
		plan,
		draft,
		existingTypologies: [],
		disciplines,
		linkedDisciplines: new Map([[address, ["h", "e", "p"]]]),
		named: false,
	});

test("describes a unit and the destinations for every editable row", () => {
	expect(check("tower:tower-0:floor:2:unit:1")).toEqual({
		title: "201",
		subtitle: "Unidade · só leitura, nada aqui é salvo",
		path: {
			value: "Torre A › 2º andar › 201",
			link: {
				text: "Mudar na faixa 1 da Torre A",
				target: {
					section: "towers",
					kind: "range",
					tower: "tower-0",
					range: "range-0-0",
				},
			},
		},
		typology: {
			value: "Tipologia A",
			link: {
				text: "Mudar na regra 1",
				target: { section: "types", kind: "rule", rule: "r1" },
			},
		},
		rooms: {
			value: ["Sala", "Cozinha"],
			link: {
				text: "Mudar na Tipologia A",
				target: { section: "types", kind: "typology", typology: "a" },
			},
		},
		disciplines: {
			value: "Hidráulica, Elétrica e Pintura.\nGeral vale sempre.",
			link: {
				text: "Mudar em Disciplinas",
				target: { section: "disciplines", kind: "step" },
			},
		},
		reservation: { value: "Usa 1 da reserva." },
	});
});

test.each([
	["tower:tower-0:floor:3:hall", "Torre A › 3º andar › Hall"],
	["tower:tower-0:ground:hall", "Torre A › Térreo › Hall de entrada"],
])("describes a hall and points to its tower: %s", (address, path) => {
	const result = check(address);
	expect(result?.subtitle).toBe("Área comum · só leitura, nada aqui é salvo");
	expect(result?.reservation.value).toBe(
		"Usa 1 da reserva.\nÉ área comum: não tem número de apartamento nem status de venda.",
	);
	expect(result?.path).toEqual({
		value: path,
		link: {
			text: "Mudar na Torre A",
			target: { section: "towers", kind: "tower", tower: "tower-0" },
		},
	});
	expect(result?.typology).toEqual({
		value: "Hall padrão",
		link: {
			text: "Mudar na Torre A",
			target: { section: "towers", kind: "tower", tower: "tower-0" },
		},
	});
	expect(result?.rooms).toEqual({
		value: ["Recepção"],
		link: {
			text: "Mudar na tipologia Hall padrão",
			target: { section: "types", kind: "typology", typology: "hall" },
		},
	});
});

test.each([
	["tower:tower-0:floor:17:area:terrace", "Torre A › 17º andar › Terraço"],
	["tower:tower-0:area:party", "Torre A › Salão de festas"],
	["project:area:garage", "Da obra › Garagem"],
])(
	"describes a common area and points to the common areas step: %s",
	(address, path) => {
		const result = check(address);
		const link = {
			text: "Mudar em Áreas comuns",
			target: { section: "areas", kind: "step" },
		};
		expect(result?.path).toEqual({ value: path, link });
		expect(result?.typology).toEqual({ value: "Sem tipologia.", link });
		expect(result?.rooms).toEqual({ value: "Sem cômodo." });
	},
);

test("follows the range that generated the unit", () => {
	expect(check("tower:tower-0:floor:12:unit:1")?.path).toEqual({
		value: "Torre A › 12º andar › 1201",
		link: {
			text: "Mudar na faixa 2 da Torre A",
			target: {
				section: "towers",
				kind: "range",
				tower: "tower-0",
				range: "range-0-1",
			},
		},
	});
});

test.each([false, true])(
	"a unit without a rule or with a conflict points to the rules: conflict=%s",
	(conflict) => {
		const unruled = {
			...draft,
			rules: conflict
				? [
						...draft.rules,
						...draft.rules.map((rule) => ({ ...rule, key: "r2" })),
					]
				: [],
		};
		const result = locationCheck({
			address: "tower:tower-0:floor:2:unit:1",
			plan: buildPlan(unruled, (key) => key),
			draft: unruled,
			existingTypologies: [],
			disciplines: [],
			linkedDisciplines: new Map(),
			named: false,
		});
		expect(result?.typology).toEqual({
			value: "Sem tipologia.",
			link: {
				text: "Mudar em Onde se aplica",
				target: { section: "types", kind: "rules" },
			},
		});
		expect(result?.rooms).toEqual({ value: "Sem cômodo." });
		expect(result?.disciplines.value).toBe("Sem disciplina específica.");
	},
);

test("an existing typology displays its rooms without an edit link", () => {
	const existing = [
		{
			id: "existing",
			name: "Tipo existente",
			locationType: "unit" as const,
			version: 1,
			rooms: [{ id: "room", name: "Quarto" }],
			locationCount: 0,
			changedLocationCount: 0,
		},
	];
	const withExisting = {
		...draft,
		rules: draft.rules.map((rule) => ({ ...rule, typology: "existing" })),
	};
	const result = locationCheck({
		address: "tower:tower-0:floor:2:unit:1",
		plan: buildPlan(withExisting, (key) => key, undefined, existing),
		draft: withExisting,
		existingTypologies: existing,
		disciplines: [],
		linkedDisciplines: new Map(),
		named: false,
	});
	expect(result?.typology.value).toBe("Tipo existente");
	expect(result?.rooms).toEqual({ value: ["Quarto"] });
});

test("a single tower is omitted from the path and range link", () => {
	const single = { ...draft, towers: draft.towers.slice(0, 1) };
	const singlePlan = buildPlan(single, (key) => key);
	const args = {
		plan: singlePlan,
		draft: single,
		existingTypologies: [],
		disciplines: [],
		linkedDisciplines: new Map(),
		named: false,
	};
	expect(
		locationCheck({ ...args, address: "tower:tower-0:floor:2:unit:1" })?.path,
	).toEqual({
		value: "2º andar › 201",
		link: {
			text: "Mudar na faixa 1",
			target: {
				section: "towers",
				kind: "range",
				tower: "tower-0",
				range: "range-0-0",
			},
		},
	});
	const hall = locationCheck({
		...args,
		address: "tower:tower-0:floor:3:hall",
	});
	expect(hall?.path).toEqual({
		value: "3º andar › Hall",
		link: {
			text: "Mudar na torre",
			target: { section: "towers", kind: "tower", tower: "tower-0" },
		},
	});
	expect(hall?.typology.link?.text).toBe("Mudar na torre");
});

test("an address absent from the plan has no check", () => {
	expect(check("tower:tower-0:floor:2:unit:99")).toBeUndefined();
});

test.each([
	{
		project: "several towers",
		named: true,
		unit: "Torre B › 17º andar › 1701",
		range: "Mudar na faixa 1 da Torre B",
		hall: "Torre B › 17º andar › Hall",
		tower: "Mudar na Torre B",
	},
	{
		project: "a single tower",
		named: false,
		unit: "17º andar › 1701",
		range: "Mudar na faixa 1",
		hall: "17º andar › Hall",
		tower: "Mudar na torre",
	},
])(
	"an extended tower of a project with $project shows its name in the path and links only when the project names it",
	({ named, unit, range, hall, tower }) => {
		const extended = {
			...draftOf({
				first: "17",
				last: "17",
				finals: "01",
				ground: false,
				hall: true,
			}),
			extend: { towerId: "tower-b" },
		};
		const extendedPlan = buildPlan(extended, (key) => key, {
			name: "Torre B",
			named,
			numbering: "digits",
			takenFloors: [],
			takenUnits: [],
			storedFloors: [],
		});
		const args = {
			plan: extendedPlan,
			draft: extended,
			existingTypologies: [],
			disciplines: [],
			linkedDisciplines: new Map(),
			named,
		};
		expect(
			locationCheck({ ...args, address: "tower:tower-0:floor:17:unit:1" })
				?.path,
		).toEqual({
			value: unit,
			link: {
				text: range,
				target: {
					section: "towers",
					kind: "range",
					tower: "tower-0",
					range: "range-0-0",
				},
			},
		});
		expect(
			locationCheck({ ...args, address: "tower:tower-0:floor:17:hall" })?.path,
		).toEqual({
			value: hall,
			link: {
				text: tower,
				target: { section: "towers", kind: "tower", tower: "tower-0" },
			},
		});
	},
);

test("writes a basement without the word andar in the path of its area", () => {
	const basementDraft = {
		...draftOf({ basements: 2, ground: false, hall: false, last: "1" }),
		floorAreas: [
			{
				key: "garage",
				tower: "tower-0",
				floor: { kind: "basement" as const, depth: 2 },
				name: "Garagem",
				typology: null,
			},
		],
	};
	const address = "tower:tower-0:basement:2:area:garage";

	const result = locationCheck({
		address,
		plan: buildPlan(basementDraft, (key) => key),
		draft: basementDraft,
		existingTypologies: [],
		disciplines: [],
		linkedDisciplines: new Map(),
		named: false,
	});

	expect(result?.path.value).toBe("Subsolo 2 › Garagem");
});
