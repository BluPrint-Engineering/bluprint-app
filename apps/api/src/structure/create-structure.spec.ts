import {
	type CreateStructureRequest,
	createStructureSchema,
	MAX_ROOMS_PER_LOCATION,
	MAX_UNITS_PER_FLOOR,
} from "@bluprint/shared";

const id = (n: number) =>
	`0190a000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;

const FLOOR = id(1);
const TYPOLOGY = id(2);
const TYPOLOGY_ROOM = id(3);

const typology = (over: Record<string, unknown> = {}) => ({
	id: TYPOLOGY,
	name: "Two bedrooms",
	locationType: "unit" as const,
	rooms: [{ id: TYPOLOGY_ROOM, name: "Kitchen" }],
	...over,
});

const location = (over: Record<string, unknown> = {}) => ({
	id: id(10),
	parentId: FLOOR,
	type: "unit" as const,
	name: "901",
	...over,
});

const request = (over: Record<string, unknown> = {}) =>
	({
		locations: [location()],
		...over,
	}) as CreateStructureRequest;

const issuesOf = (input: CreateStructureRequest) => {
	const result = createStructureSchema.safeParse(input);
	return result.success
		? []
		: result.error.issues.map(({ path, message }) => ({
				path: path.join("."),
				message,
			}));
};

const room = (n: number, over: Record<string, unknown> = {}) => ({
	id: id(100 + n),
	name: `Room ${n}`,
	...over,
});

describe("createStructureSchema refusals", () => {
	const refusals: [
		string,
		CreateStructureRequest,
		{ path: string; message: string },
	][] = [
		[
			"two disciplines share an id",
			request({
				disciplines: [
					{ id: id(20), name: "Electrical", appliesEverywhere: true },
					{ id: id(20), name: "Plumbing", appliesEverywhere: true },
				],
			}),
			{
				path: "disciplines.1.id",
				message: "Two disciplines in the request share an id.",
			},
		],
		[
			"two typologies share an id",
			request({
				typologies: [
					typology(),
					typology({ name: "Studio", rooms: [{ id: id(4), name: "Kitchen" }] }),
				],
			}),
			{
				path: "typologies.1.id",
				message: "Two typologies in the request share an id.",
			},
		],
		[
			"two typology rooms share an id",
			request({
				typologies: [
					typology({
						rooms: [
							{ id: TYPOLOGY_ROOM, name: "Kitchen" },
							{ id: TYPOLOGY_ROOM, name: "Bath" },
						],
					}),
				],
			}),
			{
				path: "typologies.0.rooms.1.id",
				message: "Two rooms in the request share an id.",
			},
		],
		[
			"a typology lists a room name twice, ignoring accents and case",
			request({
				typologies: [
					typology({
						rooms: [
							{ id: id(3), name: "Cozinha" },
							{ id: id(4), name: " cozínha " },
						],
					}),
				],
			}),
			{
				path: "typologies.0.rooms.1.name",
				message: "A typology lists the same room name twice.",
			},
		],
		[
			"two locations share an id",
			request({ locations: [location(), location({ name: "902" })] }),
			{
				path: "locations.1.id",
				message: "Two locations in the request share an id.",
			},
		],
		[
			"a floor follows a typology",
			request({
				typologies: [typology()],
				locations: [location({ type: "floor", typologyId: TYPOLOGY })],
			}),
			{
				path: "locations.0.typologyId",
				message: "Only a unit or a common area follows a typology.",
			},
		],
		[
			"a unit follows a typology of the request of another kind",
			request({
				typologies: [typology({ locationType: "common_area" })],
				locations: [location({ typologyId: TYPOLOGY })],
			}),
			{
				path: "locations.0.typologyId",
				message: "A location follows a typology of its own kind.",
			},
		],
		[
			"a floor holds rooms",
			request({
				locations: [location({ type: "floor", rooms: [room(1)] })],
			}),
			{
				path: "locations.0.rooms",
				message: "Only a unit or a common area holds rooms.",
			},
		],
		[
			"a location takes rooms out without a typology",
			request({ locations: [location({ rooms: [], droppedRooms: [id(3)] })] }),
			{
				path: "locations.0.droppedRooms",
				message: "Only a location that follows a typology takes rooms out.",
			},
		],
		[
			"a location lists dropped rooms without its rooms",
			request({
				typologies: [typology()],
				locations: [
					location({ typologyId: TYPOLOGY, droppedRooms: [TYPOLOGY_ROOM] }),
				],
			}),
			{
				path: "locations.0.droppedRooms",
				message: "A location lists the rooms it took out only with its rooms.",
			},
		],
		[
			"a location lists more rooms than the limit",
			request({
				locations: [
					location({
						rooms: Array.from({ length: MAX_ROOMS_PER_LOCATION + 1 }, (_, n) =>
							room(n),
						),
					}),
				],
			}),
			{
				path: "locations.0.rooms",
				message: `A location takes at most ${MAX_ROOMS_PER_LOCATION} rooms per request.`,
			},
		],
		[
			"a location lists the same discipline twice",
			request({
				locations: [
					location({
						disciplines: [
							{ disciplineId: id(20), applies: true },
							{ disciplineId: id(20), applies: false },
						],
					}),
				],
			}),
			{
				path: "locations.0.disciplines.1",
				message: "A location lists the same discipline twice.",
			},
		],
		[
			"two locations share a room id",
			request({
				locations: [
					location({ rooms: [room(1)] }),
					location({
						id: id(11),
						name: "902",
						rooms: [room(1, { name: "Other" })],
					}),
				],
			}),
			{
				path: "locations.1.rooms.0.id",
				message: "Two rooms in the request share an id.",
			},
		],
		[
			"a location lists a room name twice",
			request({
				locations: [
					location({ rooms: [room(1), room(2, { name: "room 1" })] }),
				],
			}),
			{
				path: "locations.0.rooms.1.name",
				message: "A location lists the same room name twice.",
			},
		],
		[
			"a room follows a typology the location does not follow",
			request({
				locations: [location({ rooms: [room(1, { typologyRoomId: id(3) })] })],
			}),
			{
				path: "locations.0.rooms.0.typologyRoomId",
				message:
					"A room that follows the typology needs a location that follows one.",
			},
		],
		[
			"a room of the typology is both kept and taken out",
			request({
				typologies: [typology()],
				locations: [
					location({
						typologyId: TYPOLOGY,
						rooms: [room(1, { typologyRoomId: TYPOLOGY_ROOM })],
						droppedRooms: [TYPOLOGY_ROOM],
					}),
				],
			}),
			{
				path: "locations.0.rooms.0.typologyRoomId",
				message: "A room of the typology is either kept or taken out, once.",
			},
		],
		[
			"a room of the typology is taken out twice",
			request({
				typologies: [typology()],
				locations: [
					location({
						typologyId: TYPOLOGY,
						rooms: [],
						droppedRooms: [TYPOLOGY_ROOM, TYPOLOGY_ROOM],
					}),
				],
			}),
			{
				path: "locations.0.droppedRooms",
				message: "A room of the typology is taken out once.",
			},
		],
		[
			"a floor takes more units than the limit",
			request({
				locations: Array.from({ length: MAX_UNITS_PER_FLOOR + 1 }, (_, n) =>
					location({ id: id(1000 + n), name: `U${n}` }),
				),
			}),
			{
				path: `locations.${MAX_UNITS_PER_FLOOR}.parentId`,
				message: `A floor takes at most ${MAX_UNITS_PER_FLOOR} units per request.`,
			},
		],
	];

	it("covers the 18 rules", () => {
		expect(refusals).toHaveLength(18);
	});

	it.each(refusals)("refuses when %s", (_name, input, expected) => {
		expect(issuesOf(input)).toEqual([expected]);
	});
});

describe("createStructureSchema acceptances", () => {
	it("accepts a typology-following location that keeps one room and drops none", () => {
		expect(
			issuesOf(
				request({
					typologies: [typology()],
					locations: [
						location({
							typologyId: TYPOLOGY,
							rooms: [room(1, { typologyRoomId: TYPOLOGY_ROOM })],
							droppedRooms: [],
						}),
					],
				}),
			),
		).toEqual([]);
	});

	it("accepts exactly the unit limit under one floor", () => {
		expect(
			issuesOf(
				request({
					locations: Array.from({ length: MAX_UNITS_PER_FLOOR }, (_, n) =>
						location({ id: id(1000 + n), name: `U${n}` }),
					),
				}),
			),
		).toEqual([]);
	});

	it("exempts a copy from the unit and room limits", () => {
		expect(
			issuesOf(
				request({
					copy: true,
					locations: Array.from({ length: MAX_UNITS_PER_FLOOR + 1 }, (_, n) =>
						location({
							id: id(1000 + n),
							name: `U${n}`,
							rooms:
								n === 0
									? Array.from({ length: MAX_ROOMS_PER_LOCATION + 1 }, (_, r) =>
											room(r),
										)
									: undefined,
						}),
					),
				}),
			),
		).toEqual([]);
	});
});
