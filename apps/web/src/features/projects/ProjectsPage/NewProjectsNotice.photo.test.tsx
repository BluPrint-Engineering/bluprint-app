import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { newProjectsQueryOptions } from "../newProjectsApi";
import { NewProjectsNotice } from "./NewProjectsNotice";

const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";

function notice(image: string | null) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Infinity } },
	});
	client.setQueryData(newProjectsQueryOptions().queryKey, {
		projects: [
			{
				id: "0190a000-0000-7000-8000-000000000030",
				name: "Residencial Aurora",
				addedBy: "Rafael Souza",
				addedByImage: image,
			},
		],
	});
	return render(
		<QueryClientProvider client={client}>
			<NewProjectsNotice />
		</QueryClientProvider>,
	);
}

describe("new project notice photo (#593)", () => {
	test("shows the adder's photo", () => {
		const { container } = notice(PHOTO);

		expect(screen.getByText("Rafael Souza")).toBeVisible();
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
		expect(container.querySelector("[data-size=sm]")).not.toBeNull();
	});

	test("shows the initials when the adder has no photo", () => {
		const { container } = notice(null);

		expect(screen.getByText("RS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});
});
