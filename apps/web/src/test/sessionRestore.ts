import { onlineManager } from "@tanstack/react-query";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { SessionDraftKind } from "@/features/auth/sessionDraft";
import { renderAt, signedIn } from "@/test/renderApp";
import { otherAccount, signInAgain, signOut } from "@/test/sessionExpiry";
import { setViewport } from "@/test/viewport";
import { configurationPage } from "./sessionRestore/configuration";
import { contractorsPage } from "./sessionRestore/contractors";
import { type Entry, openForms, type Page } from "./sessionRestore/entry";
import { facadePage } from "./sessionRestore/facade";
import { floorPage } from "./sessionRestore/floor";
import { newPinPage } from "./sessionRestore/newPin";
import { peoplePage, personPage } from "./sessionRestore/people";
import { pinsPage } from "./sessionRestore/pins";
import { planMenuPage } from "./sessionRestore/planMenu";
import { profilePage, profileWithPhotoPage } from "./sessionRestore/profile";
import { newProjectPage, unitsPage } from "./sessionRestore/projects";
import { roomsPage } from "./sessionRestore/rooms";
import { teamPage } from "./sessionRestore/team";
import { towerPage } from "./sessionRestore/tower";
import { uploadPlanPage } from "./sessionRestore/uploadPlan";
import { wizardPage } from "./sessionRestore/wizard";

export { click, pick } from "./sessionRestore/entry";

const filled = (entry: Entry) => entry.writesOnFill ?? [];

function start(page: Page) {
	if (page.phone) setViewport("phone");
	renderAt(page.path);
}

async function expireOnSave(page: Page, entry: Entry) {
	await entry.open();
	await entry.fill();
	page.server.expireNextWrite();
	await entry.submit();
	await screen.findByLabelText("E-mail");
	entry.whileSignedOut?.();
	await signInAgain();
	await page.ready();
}

async function reload(page: Page) {
	cleanup();
	start(page);
	await page.ready();
}

async function expectRestored(page: Page, entry: Entry) {
	await entry.expectTyped();
	await waitFor(() => expect(openForms(page.inline)).toEqual(entry.shows));
}

export async function expectNothingOpen(page: Page) {
	await waitFor(() => expect(openForms(page.inline)).toEqual([]));
}

export async function expectServerValue(entry: Entry) {
	await entry.open();
	await entry.expectCurrent();
	await entry.cancel();
	await entry.exit?.();
	await entry.reenter?.();
}

function entryOf(page: Page, key: string): Entry {
	const entry = page.entries[key];
	if (!entry) throw new Error(`no entry ${key}`);
	return entry;
}

async function restoreThenCancel(page: Page, entry: Entry) {
	start(page);
	await page.ready();

	await expireOnSave(page, entry);
	await expectRestored(page, entry);
	await entry.afterRestore?.();
	expect(page.server.writes).toEqual([...filled(entry), entry.request]);

	await entry.cancel();
	const { focusAfterCancel } = entry;
	if (focusAfterCancel) {
		await waitFor(async () => expect(await focusAfterCancel()).toHaveFocus());
	}
	await entry.afterCancel?.();
	await entry.exit?.();
	await entry.reenter?.();
	await expectNothingOpen(page);
}

async function runEntryRow(page: Page, key: string) {
	const entry = entryOf(page, key);
	await restoreThenCancel(page, entry);
	await expectServerValue(entry);

	await reload(page);
	await expectNothingOpen(page);
	expect(page.server.writes).toEqual([...filled(entry), entry.request]);
}

async function runHostileSequence(page: Page, key: string) {
	const entry = entryOf(page, key);
	await restoreThenCancel(page, entry);
	for (const each of Object.values(page.entries)) {
		await expectServerValue(each);
	}

	await reload(page);
	await expectNothingOpen(page);
	await expectServerValue(entry);

	await expireOnSave(page, entry);
	await expectRestored(page, entry);
	await entry.submit();
	const { focusAfterSave } = entry;
	if (focusAfterSave) {
		await waitFor(async () => expect(await focusAfterSave()).toHaveFocus());
	}
	await entry.afterSave?.();
	await entry.exit?.();
	await expectNothingOpen(page);
	expect(page.server.writes).toEqual([
		...filled(entry),
		entry.request,
		...filled(entry),
		entry.request,
		...(entry.writesOnSave ?? [entry.request]),
	]);
	await reload(page);
	await expectNothingOpen(page);
}

async function runStaleRestore(page: Page, key: string) {
	const entry = entryOf(page, key);
	const { staleRestore } = entry;
	if (!staleRestore) throw new Error(`no stale restore ${key}`);
	start(page);
	await page.ready();
	await entry.open();
	await entry.fill();
	page.server.expireNextWrite();
	await entry.submit();
	await screen.findByLabelText("E-mail");
	staleRestore.saveElsewhere();
	await signInAgain();
	await page.ready();
	await expectRestored(page, entry);

	await entry.submit();

	await staleRestore.expectChangedAlert();
	await entry.expectTyped();
	expect(staleRestore.sentVersions()).toEqual([1]);
	expect(page.server.writes).toEqual([
		...filled(entry),
		entry.request,
		entry.request,
	]);
}

async function runOtherAccount(page: Page, key: string) {
	const entry = entryOf(page, key);
	start(page);
	await page.ready();
	await entry.open();
	await entry.fill();
	page.server.expireNextWrite();
	await entry.submit();
	page.server.signInNext(otherAccount);
	await signInAgain(otherAccount);
	await page.ready();
	if (entry.openedByAddress) {
		await entry.expectCurrent();
		await entry.cancel();
	} else {
		await expectNothingOpen(page);
		await expectServerValue(entry);
	}

	await signOut(otherAccount);
	page.server.signInNext(signedIn);
	await signInAgain();
	await reload(page);
	await expectNothingOpen(page);
	expect(page.server.writes).toEqual([...filled(entry), entry.request]);
}

async function runPlainFocus(page: Page, key: string) {
	const entry = entryOf(page, key);
	const { focusAfterSave } = entry;
	const focusAfterCancel =
		entry.focusAfterPlainCancel ?? entry.focusAfterCancel;
	if (!focusAfterCancel || !focusAfterSave) throw new Error(`no focus ${key}`);
	start(page);
	await page.ready();
	await entry.open();
	await entry.cancel();
	await waitFor(async () => expect(await focusAfterCancel()).toHaveFocus());
	await entry.exit?.();
	await entry.open();
	await entry.fill();
	await entry.submit();
	await waitFor(async () => expect(await focusAfterSave()).toHaveFocus());
	expect(page.server.writes).toEqual([
		...filled(entry),
		...(entry.writesOnSave ?? [entry.request]),
	]);
}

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
	contractors: () => contractorsPage(),
	contractorsPhone: () => contractorsPage(true),
	pins: pinsPage,
	team: teamPage,
	people: () => peoplePage(false),
	peopleAlone: () => peoplePage(true),
	person: personPage,
	plan: () => newPinPage(),
	planPhone: () => newPinPage(true),
	uploadPlan: uploadPlanPage,
	uploadPlanPhone: () => uploadPlanPage(true),
	planMenu: planMenuPage,
	profile: profilePage,
	profileWithPhoto: profileWithPhotoPage,
};

type PageKey = keyof typeof PAGES;

const GROUP_OF_PAGE = {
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
	contractors: "contractors",
	contractorsPhone: "contractors",
	pins: "pins",
	team: "team",
	people: "people",
	peopleAlone: "people",
	person: "people",
	plan: "pins",
	planPhone: "pins",
	uploadPlan: "plans",
	uploadPlanPhone: "plans",
	planMenu: "plans",
	profile: "profile",
	profileWithPhoto: "profile",
} as const satisfies Record<PageKey, string>;

type PageGroup = (typeof GROUP_OF_PAGE)[PageKey];

export const PAGE_GROUPS: PageGroup[] = [
	...new Set(Object.values(GROUP_OF_PAGE)),
];

function groupOfFile(fileUrl: string): PageGroup {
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
	[56, "contractors", "createContractor", "create-contractor", "full"],
	[57, "contractorsPhone", "createContractor", "create-contractor", "entry"],
	[58, "contractors", "editFromRow", "update-contractor", "full"],
	[59, "contractors", "editFromMenu", "update-contractor", "entry"],
	[60, "pins", "editPin", "update-pin", "full"],
	[61, "team", "addPeople", "add-people", "full"],
	[62, "pins", "commentPin", "comment-pin", "full"],
	[63, "plan", "createPin", "create-pin", "full"],
	[64, "planPhone", "createPin", "create-pin", "entry"],
	[65, "people", "addPeople", "add-people", "entry"],
	[66, "peopleAlone", "addPeople", "add-people", "entry"],
	[67, "person", "addToProject", "add-people", "entry"],
	[68, "uploadPlan", "createPlan", "create-plan", "full"],
	[69, "uploadPlanPhone", "createPlan", "create-plan", "entry"],
	[70, "planMenu", "rename", "rename-plan", "full"],
	[71, "profile", "editProfile", "update-profile", "full"],
	[72, "profileWithPhoto", "removePhoto", "update-profile", "full"],
];

function rowsReturningFocus(rows: Row[]): Row[] {
	const returning = rows.filter(([, page, key]) => {
		const { focusAfterCancel, focusAfterSave } = entryOf(PAGES[page](), key);
		return focusAfterCancel !== undefined && focusAfterSave !== undefined;
	});
	vi.unstubAllGlobals();
	return returning;
}

function rowsRestoringStale(rows: Row[]): Row[] {
	const stale = rows.filter(
		([, page, key]) => entryOf(PAGES[page](), key).staleRestore !== undefined,
	);
	vi.unstubAllGlobals();
	return stale;
}

export function describeRestorationRows(fileUrl: string) {
	const group = groupOfFile(fileUrl);
	const rows = ROWS.filter(([, page]) => GROUP_OF_PAGE[page] === group);
	const fullRows = rows.filter(([, , , , sequence]) => sequence === "full");
	const entryRows = rows.filter(([, , , , sequence]) => sequence === "entry");
	const focusRows = rowsReturningFocus(rows);
	const staleRows = rowsRestoringStale(rows);

	describe("a submission lost to an expired session", () => {
		afterEach(() => {
			localStorage.clear();
			vi.unstubAllGlobals();
			onlineManager.setOnline(true);
			toast.dismiss();
		});

		test.each(entryRows)(
			"row %i: on %s, reopens %s alone, forgets it on cancel and returns focus",
			async (_row, page, entry) => {
				await runEntryRow(PAGES[page](), entry);
			},
			30_000,
		);

		test.each(fullRows)(
			"row %i: on %s, reopens %s alone, keeps every other entry on the server value and sends a restored save once",
			async (_row, page, entry) => {
				await runHostileSequence(PAGES[page](), entry);
			},
			60_000,
		);

		test.each(staleRows)(
			"row %i: on %s, sends the restored %s with the version it was opened on and meets the alert",
			async (_row, page, entry) => {
				await runStaleRestore(PAGES[page](), entry);
			},
			30_000,
		);

		test.each(fullRows)(
			"row %i: on %s, hides %s from another account",
			async (_row, page, entry) => {
				await runOtherAccount(PAGES[page](), entry);
			},
			30_000,
		);
	});

	if (focusRows.length > 0) {
		describe("a form opened and closed without any session loss", () => {
			afterEach(() => {
				localStorage.clear();
				vi.unstubAllGlobals();
				toast.dismiss();
			});

			test.each(focusRows)(
				"row %i: on %s, returns focus from %s after cancel and after save",
				async (_row, page, entry) => {
					await runPlainFocus(PAGES[page](), entry);
				},
				30_000,
			);
		});
	}
}
