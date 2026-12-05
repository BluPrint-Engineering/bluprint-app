import type { SessionDraftKind } from "@/features/auth/sessionDraft";
import { configurationPage } from "./configuration";
import { facadePage } from "./facade";
import { floorPage } from "./floor";
import { newProjectPage, unitsPage } from "./projects";
import { roomsPage } from "./rooms";
import { towerPage } from "./tower";
import { wizardPage } from "./wizard";

export const PAGES = {
	newProject: newProjectPage,
	units: unitsPage,
	wizard: () => wizardPage(false, 100),
	wizardExhausted: () => wizardPage(false, 6),
	addFloors: () => wizardPage(true, 100),
	addFloorsExhausted: () => wizardPage(true, 2),
	configuration: configurationPage,
	facade: () => facadePage("free"),
	facadeExhausted: () => facadePage("exhausted"),
	facadeBlank: () => facadePage("blank"),
	tower: () => towerPage(100),
	towerExhausted: () => towerPage(0),
	floor: () => floorPage(100),
	floorExhausted: () => floorPage(0),
	unit: () => roomsPage("unit", 100),
	unitExhausted: () => roomsPage("unit", 0),
	commonArea: () => roomsPage("area", 100),
};

export type PageKey = keyof typeof PAGES;

export const GROUP_OF_PAGE = {
	newProject: "projects",
	units: "projects",
	configuration: "projects",
	facade: "facade",
	facadeExhausted: "facade",
	facadeBlank: "facade",
	tower: "tower",
	towerExhausted: "tower",
	floor: "floor",
	floorExhausted: "floor",
	unit: "rooms",
	unitExhausted: "rooms",
	commonArea: "rooms",
	wizard: "wizard",
	wizardExhausted: "wizard",
	addFloors: "wizard",
	addFloorsExhausted: "wizard",
} as const satisfies Record<PageKey, string>;

export type PageGroup = (typeof GROUP_OF_PAGE)[PageKey];

export const PAGE_GROUPS: PageGroup[] = [
	...new Set(Object.values(GROUP_OF_PAGE)),
];

export function groupOfFile(fileUrl: string): PageGroup {
	const name = new URL(fileUrl).pathname.replace(/^.*\/(.*)\.test\.tsx$/, "$1");
	const group = PAGE_GROUPS.find((candidate) => candidate === name);
	if (!group) {
		throw new Error(
			`${fileUrl} names no group of screens; expected one of ${PAGE_GROUPS.join(", ")}`,
		);
	}
	return group;
}

export type Row = [
	row: number,
	page: PageKey,
	entry: string,
	kind: SessionDraftKind,
	sequence: "full" | "entry",
];

export const ROWS: Row[] = [
	[1, "newProject", "createProject", "create-project", "full"],
	[2, "units", "reservations", "update-reservations", "full"],
	[3, "configuration", "renameProject", "rename-project", "full"],
	[4, "configuration", "reservation", "change-reservation", "full"],
	[5, "configuration", "createTypology", "create-typology", "full"],
	[6, "configuration", "renameTypology", "update-typology", "entry"],
	[7, "configuration", "editRooms", "update-typology", "full"],
	[8, "facade", "addTower", "create-structure", "entry"],
	[9, "facade", "addArea", "create-structure", "entry"],
	[10, "facadeExhausted", "areaRowReservation", "change-reservation", "entry"],
	[11, "facade", "renameArea", "rename-location", "entry"],
	[12, "tower", "renameTower", "rename-location", "entry"],
	[13, "tower", "duplicateTower", "duplicate-location", "entry"],
	[14, "towerExhausted", "duplicateReservation", "change-reservation", "entry"],
	[15, "tower", "renameArea", "rename-location", "entry"],
	[16, "tower", "addArea", "create-structure", "entry"],
	[17, "towerExhausted", "areaRowReservation", "change-reservation", "entry"],
	[18, "floor", "renameFloor", "rename-location", "full"],
	[19, "floor", "duplicateFloor", "duplicate-location", "full"],
	[
		20,
		"floorExhausted",
		"duplicateFloorReservation",
		"change-reservation",
		"full",
	],
	[21, "floor", "renameUnit", "rename-location", "entry"],
	[22, "floor", "duplicateUnit", "duplicate-location", "entry"],
	[
		23,
		"floorExhausted",
		"duplicateUnitReservation",
		"change-reservation",
		"entry",
	],
	[24, "floor", "renameArea", "rename-location", "entry"],
	[25, "floor", "addUnit", "create-structure", "full"],
	[26, "floor", "addArea", "create-structure", "entry"],
	[27, "floorExhausted", "unitRowReservation", "change-reservation", "entry"],
	[28, "floorExhausted", "areaRowReservation", "change-reservation", "entry"],
	[29, "unit", "rename", "rename-location", "entry"],
	[30, "unit", "duplicate", "duplicate-location", "entry"],
	[31, "unitExhausted", "duplicateReservation", "change-reservation", "entry"],
	[32, "unit", "changeTypology", "change-typology", "full"],
	[33, "unit", "addRoom", "add-room", "full"],
	[34, "unit", "renameRoom", "rename-room", "full"],
	[35, "commonArea", "rename", "rename-location", "entry"],
	[36, "commonArea", "addRoom", "add-room", "entry"],
	[37, "commonArea", "renameRoom", "rename-room", "entry"],
	[38, "wizard", "create", "create-structure", "entry"],
	[39, "wizardExhausted", "reservation", "change-reservation", "entry"],
	[40, "addFloors", "create", "create-structure", "entry"],
	[41, "addFloorsExhausted", "reservation", "change-reservation", "entry"],
	[42, "tower", "addAreaFromMenu", "create-structure", "entry"],
	[43, "facade", "addAreaFromMenu", "create-structure", "entry"],
	[44, "facadeBlank", "addTower", "create-structure", "entry"],
	[45, "commonArea", "changeTypology", "change-typology", "entry"],
	[46, "configuration", "createCommonAreaTypology", "create-typology", "entry"],
	[47, "unit", "newDiscipline", "create-discipline", "full"],
	[48, "commonArea", "newDiscipline", "create-discipline", "entry"],
	[49, "floor", "newDiscipline", "create-discipline", "entry"],
	[50, "tower", "newDiscipline", "create-discipline", "entry"],
	[51, "configuration", "copyTypology", "copy-typology", "full"],
	[52, "floor", "newDisciplineInBatch", "create-discipline", "entry"],
	[53, "tower", "newDisciplineInBatch", "create-discipline", "entry"],
	[54, "unit", "newDisciplineInBatch", "create-discipline", "entry"],
	[55, "commonArea", "newDisciplineInBatch", "create-discipline", "entry"],
];
