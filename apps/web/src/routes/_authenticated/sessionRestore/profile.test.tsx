import { vi } from "vitest";
import { describeRestorationRows } from "@/test/sessionRestore";

vi.mock("@/features/account/photo/reduceProfilePhoto", async (original) => ({
	...(await original<
		typeof import("@/features/account/photo/reduceProfilePhoto")
	>()),
	...(await import("@/test/profilePhotoReading")).photoReading,
}));

describeRestorationRows(import.meta.url);
