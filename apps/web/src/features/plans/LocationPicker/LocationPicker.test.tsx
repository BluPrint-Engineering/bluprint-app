import type { Structure } from "@bluprint/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { LocationPicker, type PickedLocations } from "./LocationPicker";

const unit = (name: string) => ({
	id: `u-${name}`,
	name,
	typology: null,
	changes: [],
});

const floor = (name: string, units: string[]) => ({
	id: `f-${name}`,
	name,
	position: 0,
	units: units.map(unit),
	commonAreas: [],
});

const structure = {
	towers: [
		{
			id: "t-a",
			name: "Torre A",
			commonAreas: [],
			floors: [
				floor("1º andar", ["101", "102", "103"]),
				floor("2º andar", ["201", "202"]),
				floor("3º andar", ["301", "302", "303", "304"]),
			],
		},
		{
			id: "t-b",
			name: "Torre B",
			commonAreas: [],
			floors: [floor("1º andar", ["B101", "B102"])],
		},
	],
	commonAreas: [],
	counts: { towers: 2, floors: 4, units: 11, commonAreas: 0 },
} as unknown as Structure;

function renderPicker(origin: string, onPick = vi.fn(), seed = [origin]) {
	function Harness() {
		const [ids, setIds] = useState(seed);
		return (
			<LocationPicker
				structure={structure}
				origin={origin}
				selected={ids}
				onChange={(picked: PickedLocations) => {
					setIds(picked.ids);
					onPick(picked);
				}}
			/>
		);
	}
	render(<Harness />);
	return onPick;
}

const box = (name: string) => screen.getByRole("button", { name });

describe("LocationPicker", () => {
	it("shows as marked the ids its caller passes in selected", () => {
		renderPicker("u-202");

		expect(box("Unidade 202")).toHaveAttribute("aria-pressed", "true");
		expect(box("Unidade 201")).not.toHaveAttribute("aria-pressed", "true");
	});

	it("marks a unit and returns the ids with their count", async () => {
		const onPick = renderPicker("u-202");

		await userEvent.click(box("Unidade 101"));

		expect(onPick).toHaveBeenLastCalledWith({
			ids: ["u-202", "u-101"],
			count: 2,
		});
	});

	it("marks a whole stack from its final, skipping floors without it", async () => {
		const onPick = renderPicker("u-202");

		await userEvent.click(box("Final 03, todos os andares"));
		expect(box("Final 03, todos os andares")).toHaveAttribute(
			"aria-pressed",
			"true",
		);

		expect(onPick.mock.lastCall?.[0].ids.sort()).toEqual([
			"u-103",
			"u-202",
			"u-303",
		]);
	});

	it("marks a whole floor from its number and no longer shows it pressed once one unit is cleared", async () => {
		const onPick = renderPicker("u-202");

		await userEvent.click(box("3º andar, todas as unidades"));
		expect(box("3º andar, todas as unidades")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		expect(onPick.mock.lastCall?.[0].count).toBe(5);

		await userEvent.click(box("Unidade 302"));
		expect(box("3º andar, todas as unidades")).toHaveAttribute(
			"aria-pressed",
			"false",
		);
		expect(onPick.mock.lastCall?.[0].count).toBe(4);
	});

	it("shows one tower at a time and opens on the tower of the origin", async () => {
		renderPicker("u-B102");

		expect(box("Unidade B102")).toHaveAttribute("aria-pressed", "true");
		expect(screen.queryByRole("button", { name: "Unidade 101" })).toBeNull();

		await userEvent.click(screen.getByRole("radio", { name: "Torre A" }));
		expect(box("Unidade 101")).toBeInTheDocument();
	});

	it("pins an origin that is not a unit above the facade and counts it", async () => {
		const onPick = renderPicker("f-2º andar");

		expect(screen.getByText("2º andar", { selector: "span" })).toBeVisible();

		await userEvent.click(box("Unidade 101"));
		expect(onPick).toHaveBeenLastCalledWith({
			ids: ["f-2º andar", "u-101"],
			count: 2,
		});
	});

	it("draws no fixed line and keeps the first tower when the origin is unknown", () => {
		const { container } = render(
			<LocationPicker
				structure={structure}
				origin="nowhere"
				selected={[]}
				onChange={vi.fn()}
			/>,
		);

		expect(container.querySelector("p")).toBeNull();
		expect(box("Unidade 101")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Unidade B101" })).toBeNull();
	});
});
