import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
	A_201,
	cell,
	checkApi,
	checkPanel,
	fakeWindowScroll,
	noCheckShown,
	openWizard,
	rendered,
	resetAfterCheck,
	seeded,
	toPreview,
	VIEWPORTS,
} from "@/test/locationCheck";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { OBRA, user, WIZARD_PATH } from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

afterEach(resetAfterCheck);

const closeControls = [
	[
		"the Prévia link",
		() => within(checkPanel()).getByRole("link", { name: "Prévia" }),
	],
	[
		"the close button",
		() =>
			within(checkPanel()).getByRole("button", {
				name: "Fechar a conferência",
			}),
	],
] as const;

test.each(
	VIEWPORTS.flatMap((viewport) =>
		closeControls.map(
			([label, control]) => [viewport, label, control] as const,
		),
	),
)(
	"on the %s, returns to the preview at the scroll it was opened at, with focus on the cell, through %s",
	async (viewport, _, control) => {
		setViewport(viewport);
		seeded();
		const { router } = openWizard();
		await toPreview(viewport);
		await rendered(router);
		const scrolled = fakeWindowScroll(640);
		const entries = router.history.length;

		await user.click(await cell("201, Tipologia A"));
		expect(router.history.length).toBe(entries + 1);
		window.scrollTo({ top: 900 });
		await user.click(control());

		await waitFor(() =>
			expect(router.state.location.search).not.toHaveProperty("check"),
		);
		noCheckShown();
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
		expect(scrolled()).toBe(640);
		expect(router.history.length).toBe(entries + 1);
	},
);

test.each(VIEWPORTS)(
	"on the %s, returns to the preview at the scroll it was opened at, with focus on the cell, through the device's back, without the discard question",
	async (viewport) => {
		setViewport(viewport);
		seeded();
		stubApi(signedIn, { api: checkApi().handler });
		const { router } = renderAt("/projects", { browserHistory: true });
		await act(() =>
			router.navigate({
				to: "/projects/$projectId/structure/new",
				params: { projectId: OBRA.id },
			}),
		);
		await toPreview(viewport);
		await rendered(router);
		const scrolled = fakeWindowScroll(640);
		await user.click(await cell("201, Tipologia A"));
		checkPanel();
		window.scrollTo({ top: 900 });

		act(() => router.history.back());

		await waitFor(() =>
			expect(router.state.location.search).not.toHaveProperty("check"),
		);
		expect(router.state.location.pathname).toBe(WIZARD_PATH);
		noCheckShown();
		expect(
			screen.queryByText("Descartar o que você montou?"),
		).not.toBeInTheDocument();
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
		expect(scrolled()).toBe(640);
	},
);

test.each(VIEWPORTS)(
	"on the %s, reopens the same check on the same step after a reload",
	async (viewport) => {
		setViewport(viewport);
		seeded();
		const { router } = openWizard();
		await toPreview(viewport);
		await user.click(await cell("201, Tipologia A"));
		const address = router.state.location.href;
		cleanup();

		openWizard(address);

		const panel = await waitFor(checkPanel);
		expect(
			within(panel).getByRole("heading", { name: "201" }),
		).toBeInTheDocument();
		if (viewport === "phone") {
			expect(screen.getByText("Passo 5 de 5")).toBeInTheDocument();
		}
		await user.click(
			within(panel).getByRole("button", { name: "Fechar a conferência" }),
		);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
	},
);

test.each(VIEWPORTS)(
	"on the %s, ignores a check of a location the draft no longer has",
	async (viewport) => {
		setViewport(viewport);
		seeded();
		const step = viewport === "phone" ? "step=5&" : "";

		openWizard(`${WIZARD_PATH}?${step}check=tower:tower-a:floor:9:unit:1`);

		expect(await cell("201, Tipologia A")).toBeInTheDocument();
		noCheckShown();
	},
);

test.each(VIEWPORTS)(
	"on the %s, returns focus to the cell after a check opened over an ignored one in the address",
	async (viewport) => {
		setViewport(viewport);
		seeded();
		const step = viewport === "phone" ? "step=5&" : "";
		openWizard(`${WIZARD_PATH}?${step}check=tower:tower-a:floor:9:unit:1`);

		await user.click(await cell("201, Tipologia A"));
		await user.click(
			within(checkPanel()).getByRole("button", {
				name: "Fechar a conferência",
			}),
		);

		await waitFor(noCheckShown);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
	},
);

test("on the phone, ignores a check in the address while another step is open and drops it from the address", async () => {
	setViewport("phone");
	seeded();

	const { router } = openWizard(`${WIZARD_PATH}?step=2&check=${A_201}`);

	expect(
		await screen.findByRole("heading", { level: 2, name: "Áreas comuns" }),
	).toBeInTheDocument();
	await waitFor(() =>
		expect(router.state.location.search).toEqual({ step: 2 }),
	);
	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
