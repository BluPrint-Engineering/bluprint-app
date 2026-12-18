import { useBlocker } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { SIGN_OUT_REQUEST } from "@/features/structure";

export function useProfileLeaveGuard(dirty: boolean) {
	const [signOutAsked, setSignOutAsked] = useState(false);
	const signOutAnswer = useRef<((allowed: boolean) => void) | undefined>(
		undefined,
	);
	const bypassBlock = useRef(false);
	const navigation = useBlocker({
		// the login redirect of an expired session must not wait for an answer
		shouldBlockFn: ({ current, next }) =>
			dirty &&
			!bypassBlock.current &&
			next.pathname !== "/login" &&
			current.pathname !== next.pathname,
		enableBeforeUnload: false,
		withResolver: true,
	});

	useEffect(() => {
		function signOut(event: Event) {
			if (
				!dirty ||
				!(event instanceof CustomEvent) ||
				typeof event.detail !== "function"
			)
				return;
			event.preventDefault();
			signOutAnswer.current = event.detail;
			setSignOutAsked(true);
		}
		window.addEventListener(SIGN_OUT_REQUEST, signOut);
		return () => {
			window.removeEventListener(SIGN_OUT_REQUEST, signOut);
			signOutAnswer.current?.(false);
			signOutAnswer.current = undefined;
		};
	}, [dirty]);

	return {
		open: signOutAsked || navigation.status === "blocked",
		stay: () => {
			setSignOutAsked(false);
			signOutAnswer.current?.(false);
			signOutAnswer.current = undefined;
			navigation.reset?.();
		},
		leave: () => {
			setSignOutAsked(false);
			if (signOutAnswer.current) {
				const answer = signOutAnswer.current;
				signOutAnswer.current = undefined;
				answer(true);
				return;
			}
			bypassBlock.current = true;
			navigation.proceed?.();
		},
	};
}
