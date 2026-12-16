const NAMED_MAILBOX =
	/^([^<>\r\n]*[^<>\s][^<>\r\n]*?)[ \t]*<([^<>\s@]+@[^<>\s@]+)>$/;

export interface NamedMailbox {
	name: string;
	address: string;
}

export function parseNamedMailbox(value: string): NamedMailbox | undefined {
	const [, name, address] = NAMED_MAILBOX.exec(value) ?? [];
	return name && address ? { name: name.trim(), address } : undefined;
}
