import type { PersonListItem, PinEvent } from "@bluprint/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { UserMenu } from "@/features/account/AppLayout/UserMenu";
import { organizationQueryOptions } from "@/features/account/api";
import { PersonRow } from "@/features/people/PeoplePage/PersonRow";
import { pinEventsQueryOptions } from "@/features/pins/api/pinEvents";
import { PinComments } from "@/features/pins/PinDetail/Comments/PinComments";
import { TeamFaces } from "@/features/projects/components/TeamFaces";
import { teamQueryOptions } from "@/features/team/api";

const PROJECT = "0190a000-0000-7000-8000-000000000010";
const PIN = "0190a000-0000-7000-8000-000000000011";
const MARINA = "/api/profile-photos/0190a000-0000-7000-8000-0000000000a1";
const RAFAEL = "/api/profile-photos/0190a000-0000-7000-8000-0000000000a2";
const PAULA = "/api/profile-photos/0190a000-0000-7000-8000-0000000000a3";

const person = {
	userId: "rafael",
	name: "Rafael Souza",
	image: RAFAEL,
	email: "rafael@horizonte.test",
	role: "manager",
	projects: [{ projectId: PROJECT, name: "Residencial Aurora" }],
} satisfies PersonListItem;

function comment(
	authorName: string | null,
	authorImage: string | null,
): PinEvent {
	return {
		id:
			authorName === null
				? "0190a000-0000-7000-8000-000000000022"
				: "0190a000-0000-7000-8000-000000000021",
		type: "comment",
		authorId: authorName === null ? null : "paula",
		authorName,
		authorImage,
		occurredAt: "2026-12-01T12:00:00.000Z",
		text: "Rejunte refeito",
	};
}

function Sheet() {
	return (
		<>
			<section aria-label="Menu da conta">
				<UserMenu
					user={{
						name: "Marina Costa",
						email: "marina@horizonte.test",
						image: MARINA,
					}}
				/>
			</section>
			<section aria-label="Equipe da obra">
				<TeamFaces projectId={PROJECT} />
			</section>
			<section aria-label="Pessoas">
				<ul>
					<PersonRow person={person} viewer desktop={false} />
				</ul>
			</section>
			<section aria-label="Histórico do pin">
				<PinComments
					projectId={PROJECT}
					pinId={PIN}
					canComment={false}
					onGone={() => {}}
				/>
			</section>
		</>
	);
}

describe("gallery L1, the five person-circle areas (#593)", () => {
	test("shows the photos, and Ex-integrante with the grey circle after deletion", async () => {
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, staleTime: Infinity } },
		});
		client.setQueryData(organizationQueryOptions.queryKey, null);
		client.setQueryData(teamQueryOptions(PROJECT).queryKey, {
			members: [
				{
					userId: "rafael",
					name: "Rafael Souza",
					image: RAFAEL,
					role: "manager",
				},
				{
					userId: "paula",
					name: "Paula Rocha",
					image: PAULA,
					role: "assistant",
				},
				{
					userId: "tiago",
					name: "Tiago Almeida",
					image: null,
					role: "assistant",
				},
			],
			admins: [],
		});
		client.setQueryData(pinEventsQueryOptions(PROJECT, PIN).queryKey, {
			items: [comment("Paula Rocha", PAULA), comment(null, null)],
		});
		const root = createRootRoute({ component: Sheet });
		const router = createRouter({
			routeTree: root.addChildren([
				createRoute({
					getParentRoute: () => root,
					path: "/profile",
					component: () => null,
				}),
				createRoute({
					getParentRoute: () => root,
					path: "/projects/$projectId/team",
					component: () => null,
				}),
			]),
			history: createMemoryHistory({ initialEntries: ["/"] }),
		});
		render(
			<QueryClientProvider client={client}>
				<RouterProvider router={router} />
			</QueryClientProvider>,
		);

		const menu = await screen.findByRole("region", { name: "Menu da conta" });
		const faces = screen.getByRole("region", { name: "Equipe da obra" });
		const people = screen.getByRole("region", { name: "Pessoas" });
		const history = screen.getByRole("region", { name: "Histórico do pin" });
		const rows = within(history).getAllByRole("listitem");

		expect(
			within(menu).getByRole("button").querySelector("img"),
		).toHaveAttribute("src", MARINA);
		expect(faces.querySelectorAll("img")[0]).toHaveAttribute("src", RAFAEL);
		expect(faces.querySelectorAll("img")[1]).toHaveAttribute("src", PAULA);
		expect(within(faces).getByText("TA")).toBeInTheDocument();
		expect(people.querySelector("img")).toHaveAttribute("src", RAFAEL);
		expect(rows[0]).toHaveTextContent("Paula Rocha");
		expect(rows[0]?.querySelector("img")).toHaveAttribute("src", PAULA);
		expect(rows[1]).toHaveTextContent("Ex-integrante");
		expect(
			rows[1]?.querySelector("[data-testid=deleted-account]"),
		).not.toBeNull();
	});
});
