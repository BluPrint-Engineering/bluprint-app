import { inviteMessage } from "../../../test/fixtures/mail-fixtures";
import { MemoryMailTransport } from "./memory-mail-transport";

describe("MemoryMailTransport", () => {
	test("keeps each message in sent as it came", async () => {
		const memory = new MemoryMailTransport();
		const first = inviteMessage();
		const second = inviteMessage({ template: "password-reset" });

		await memory.send(first);
		await memory.send(second);

		expect(memory.sent).toEqual([first, second]);
	});

	test("failNext fails only the next send, with that reason, and keeps nothing from it", async () => {
		const memory = new MemoryMailTransport();
		memory.failNext("unavailable");

		await expect(memory.send(inviteMessage())).rejects.toMatchObject({
			reason: "unavailable",
		});
		const kept = inviteMessage();
		await memory.send(kept);

		expect(memory.sent).toEqual([kept]);
	});

	test("clear empties sent and drops a failure not yet used", async () => {
		const memory = new MemoryMailTransport();
		await memory.send(inviteMessage());
		memory.failNext("rejected");

		memory.clear();
		await memory.send(inviteMessage());

		expect(memory.sent).toHaveLength(1);
	});
});
