import { cleanup, screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import { renderAt, signedIn } from "@/test/renderApp";
import { otherAccount, signInAgain, signOut } from "@/test/sessionExpiry";
import { setViewport } from "@/test/viewport";

import { type Entry, openForms, type Page } from "./entry";

export function start(page: Page) {
	if (page.phone) setViewport("phone");
	renderAt(page.path);
}

export async function expireOnSave(page: Page, entry: Entry) {
	await entry.open();
	await entry.fill();
	page.server.expireNextWrite();
	await entry.submit();
	await screen.findByLabelText("E-mail");
	entry.whileSignedOut?.();
	await signInAgain();
	await page.ready();
}

export async function reload(page: Page) {
	cleanup();
	start(page);
	await page.ready();
}

export async function expectRestored(page: Page, entry: Entry) {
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

export function entryOf(page: Page, key: string): Entry {
	const entry = page.entries[key];
	if (!entry) throw new Error(`no entry ${key}`);
	return entry;
}

export async function restoreThenCancel(page: Page, entry: Entry) {
	start(page);
	await page.ready();

	await expireOnSave(page, entry);
	await expectRestored(page, entry);
	await entry.afterRestore?.();
	expect(page.server.writes).toEqual([entry.request]);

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

export async function runEntryRow(page: Page, key: string) {
	const entry = entryOf(page, key);
	await restoreThenCancel(page, entry);
	await expectServerValue(entry);

	await reload(page);
	await expectNothingOpen(page);
	expect(page.server.writes).toEqual([entry.request]);
}

export async function runHostileSequence(page: Page, key: string) {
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
		entry.request,
		entry.request,
		entry.request,
	]);
	await reload(page);
	await expectNothingOpen(page);
}

export async function runStaleRestore(page: Page, key: string) {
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
	expect(page.server.writes).toEqual([entry.request, entry.request]);
}

export async function runOtherAccount(page: Page, key: string) {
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
	expect(page.server.writes).toEqual([entry.request]);
}

export async function runPlainFocus(page: Page, key: string) {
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
	expect(page.server.writes).toEqual([entry.request]);
}
