import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { teamQueryOptions } from "@/features/team/api";
import { TeamFaces } from "./TeamFaces";

const PROJECT = "0190a000-0000-7000-8000-000000000010";
const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";

function renderFaces(image: string | null) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Infinity } },
	});
	client.setQueryData(teamQueryOptions(PROJECT).queryKey, {
		members: [
			{
				userId: "rafael",
				name: "Rafael Souza",
				image,
				role: "manager",
			},
		],
		admins: [],
	});
	const root = createRootRoute({
		component: () => (
			<QueryClientProvider client={client}>
				<TeamFaces projectId={PROJECT} />
			</QueryClientProvider>
		),
	});
	const router = createRouter({
		routeTree: root.addChildren([
			createRoute({
				getParentRoute: () => root,
				path: "/projects/$projectId/team",
				component: () => null,
			}),
		]),
		history: createMemoryHistory({ initialEntries: ["/"] }),
	});
	return render(<RouterProvider router={router} />);
}

describe("project faces photo (#593)", () => {
	test("shows the team photo in the face stack", async () => {
		const { container } = renderFaces(PHOTO);

		expect(
			await screen.findByRole("link", { name: "Equipe: 1 pessoa" }),
		).toBeVisible();
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
		expect(container.querySelector("[data-size=sm]")).not.toBeNull();
	});

	test("shows the initials when the person has no photo", async () => {
		const { container } = renderFaces(null);

		expect(await screen.findByText("RS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});
});
