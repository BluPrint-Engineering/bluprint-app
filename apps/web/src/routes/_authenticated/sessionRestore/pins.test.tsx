import { vi } from "vitest";
import { describeRestorationRows } from "@/test/sessionRestore";

vi.mock("@/features/files/reduceImage", async (original) => ({
	...(await original<typeof import("@/features/files/reduceImage")>()),
	reduceImage: async () => ({
		photo: new Blob(["photo"], { type: "image/jpeg" }),
		thumbnail: new Blob(["thumbnail"], { type: "image/jpeg" }),
		width: 2048,
		height: 1536,
	}),
}));

describeRestorationRows(import.meta.url);
