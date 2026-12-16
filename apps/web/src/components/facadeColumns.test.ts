import { describe, expect, it } from "vitest";
import { balancedColumns, cellsPerRow } from "./facadeColumns";

describe("balancedColumns", () => {
	it("splits 10 units that fit 7 per row into 2 rows of 5", () => {
		expect(balancedColumns(10, 7)).toBe(5);
	});

	it("splits 20 houses that fit 8 per row into 3 rows of 7", () => {
		expect(balancedColumns(20, 8)).toBe(7);
	});

	it("keeps one row when everything fits", () => {
		expect(balancedColumns(10, 12)).toBe(10);
	});

	it("falls back to one column when not even one cell fits", () => {
		expect(balancedColumns(4, 0)).toBe(1);
	});
});

describe("cellsPerRow", () => {
	it("fits 5 cells of 60 px with 6 px gaps in a 330 px column", () => {
		expect(cellsPerRow(330, 60, 6)).toBe(5);
	});

	it("does not count a gap after the last cell", () => {
		expect(cellsPerRow(324, 60, 6)).toBe(5);
	});

	it("never returns less than one", () => {
		expect(cellsPerRow(20, 60, 6)).toBe(1);
	});
});
