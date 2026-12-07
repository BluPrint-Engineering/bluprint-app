import { describe, expect, test } from "vitest";
import { tower } from "@/test/structureApi/builders";
import { withCobertura } from "./addFloorsFixtures";
import { newFloorsLead } from "./towerNow";

describe("newFloorsLead", () => {
	test("tells where the floors enter", () => {
		expect(newFloorsLead(withCobertura(), true)).toBe(
			"Os andares novos entram na Torre B pela ordem do número, com as suas faixas e finais.",
		);
		expect(newFloorsLead(withCobertura(), false)).toBe(
			"Os andares novos entram na obra pela ordem do número, com as suas faixas e finais.",
		);
		expect(newFloorsLead(tower("Torre C"), true)).toBe(
			"Os andares novos entram na Torre C pela ordem do número, com as suas faixas e finais.",
		);
	});
});
