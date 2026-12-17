import { useEffect, useState } from "react";
import { type InviteLookup, lookupInvitation, type OpenInvite } from "../api";

type LookupState = { kind: "loading" } | { kind: "failed" } | InviteLookup;

export function useInviteLookup(token: string) {
	const [state, setState] = useState<LookupState>({ kind: "loading" });
	const [request, setRequest] = useState({ token });

	useEffect(() => {
		const controller = new AbortController();
		lookupInvitation(request.token, controller.signal).then(
			(result) => {
				if (!controller.signal.aborted) setState(result);
			},
			() => {
				if (!controller.signal.aborted) setState({ kind: "failed" });
			},
		);
		return () => controller.abort();
	}, [request]);

	function reload() {
		setState({ kind: "loading" });
		setRequest({ token });
	}

	function updateOpen(update: (current: OpenInvite) => OpenInvite) {
		setState((current) =>
			current.kind === "open" ? update(current) : current,
		);
	}

	return { state, reload, updateOpen };
}
