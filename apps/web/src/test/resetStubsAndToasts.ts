import { toast } from "sonner";
import { vi } from "vitest";

export function resetStubsAndToasts() {
	vi.unstubAllGlobals();
	toast.dismiss();
}
