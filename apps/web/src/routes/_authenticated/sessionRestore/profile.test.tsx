import { screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { SAVED_PHOTO } from "@/test/profilePhoto";
import { renderAt, signedIn } from "@/test/renderApp";
import { signInAgain } from "@/test/sessionExpiry";
import { describeRestorationRows } from "@/test/sessionRestore";
import { profilePage, removePhoto } from "@/test/sessionRestore/profile";

vi.mock("@/features/account/photo/reduceProfilePhoto", async (original) => ({
	...(await original<
		typeof import("@/features/account/photo/reduceProfilePhoto")
	>()),
	...(await import("@/test/profilePhotoReading")).photoReading,
}));

describeRestorationRows(import.meta.url);

function sentProfiles() {
	return vi
		.mocked(fetch)
		.mock.calls.filter(([, init]) => init?.method === "PATCH")
		.map(([, init]) => JSON.parse(String(init?.body)));
}

describe("#590: a removed photo lost to an expired session", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	test("comes back removed after signing in again and saves as removed once", async () => {
		const page = profilePage(SAVED_PHOTO);
		renderAt(page.path);
		await page.ready();
		await removePhoto.open();
		await removePhoto.fill();
		page.server.expireNextWrite();
		await removePhoto.submit();
		await screen.findByLabelText("E-mail");
		await signInAgain();
		await page.ready();

		await removePhoto.expectTyped();
		await removePhoto.submit();

		expect(await screen.findByText("Perfil salvo.")).toBeInTheDocument();
		expect(sentProfiles()).toEqual([
			{ name: signedIn.user.name, photo: "removed" },
			{ name: signedIn.user.name, photo: "removed" },
		]);
	});
});
