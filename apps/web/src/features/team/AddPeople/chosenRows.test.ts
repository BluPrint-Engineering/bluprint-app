import { describe, expect, test } from "vitest";
import { batchOf } from "./chosenRows";

describe("a restored add-people draft keeps the photo (#593)", () => {
	test("writes the chosen photo into the draft the session saves", () => {
		const batch = batchOf([
			{
				kind: "member",
				userId: "rafael",
				name: "Rafael Souza",
				role: "manager",
				image: "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa",
			},
		]);

		expect(batch.people).toEqual([
			{
				userId: "rafael",
				name: "Rafael Souza",
				role: "manager",
				image: "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa",
			},
		]);
	});
});
