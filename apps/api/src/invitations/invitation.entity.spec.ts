import { invitationStatuses } from "@bluprint/shared";
import { invitationStatus } from "./invitation.entity";

describe("invitation statuses", () => {
	test("the Postgres enum lists exactly the shared invitation statuses", () => {
		expect(invitationStatus.enumValues).toEqual([...invitationStatuses]);
	});
});
