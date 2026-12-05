import { onlineManager } from "@tanstack/react-query";
import { toast } from "sonner";
import { afterEach, describe, test, vi } from "vitest";
import { GROUP_OF_PAGE, groupOfFile, PAGES, ROWS, type Row } from "./rows";
import {
	entryOf,
	runEntryRow,
	runHostileSequence,
	runOtherAccount,
	runPlainFocus,
	runStaleRestore,
} from "./run";

export function rowsReturningFocus(rows: Row[]): Row[] {
	const returning = rows.filter(([, page, key]) => {
		const { focusAfterCancel, focusAfterSave } = entryOf(PAGES[page](), key);
		return focusAfterCancel !== undefined && focusAfterSave !== undefined;
	});
	vi.unstubAllGlobals();
	return returning;
}

export function rowsRestoringStale(rows: Row[]): Row[] {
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
