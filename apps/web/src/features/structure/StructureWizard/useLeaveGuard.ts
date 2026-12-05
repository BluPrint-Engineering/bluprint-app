import { useBlocker } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { SIGN_OUT_REQUEST } from "../structureDraftStore";
import type { DraftStorage } from "./draft/useDraftStorage";

export function useLeaveGuard({
	dirty,
	setDirty,
	storage,
	extending,
	onDiscardInPlace,
}: {
	dirty: boolean;
	setDirty: (dirty: boolean) => void;
	storage: DraftStorage;
	extending: boolean;
	onDiscardInPlace: () => void;
}) {
	const { key, staleRef } = storage;
	const [discardOpen, setDiscardOpen] = useState(false);
	const signOutAnswer = useRef<((allowed: boolean) => void) | undefined>(
		undefined,
	);
	const bypassBlock = useRef(false);
	const navigationBlocker = useBlocker({
		shouldBlockFn: ({ current, next }) =>
			dirty &&
			!staleRef.current &&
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
			setDiscardOpen(true);
		}
		window.addEventListener(SIGN_OUT_REQUEST, signOut);
		return () => {
			window.removeEventListener(SIGN_OUT_REQUEST, signOut);
			signOutAnswer.current?.(false);
			signOutAnswer.current = undefined;
		};
	}, [dirty]);

	return {
		askToDiscard: () => setDiscardOpen(true),
		allowLeaving: () => {
			bypassBlock.current = true;
		},
		dialog: {
			open: discardOpen || navigationBlocker.status === "blocked",
			extending,
			onCancel: () => {
				setDiscardOpen(false);
				signOutAnswer.current?.(false);
				signOutAnswer.current = undefined;
				navigationBlocker.reset?.();
			},
			onDiscard: () => {
				if (!staleRef.current) localStorage.removeItem(key);
				setDirty(false);
				setDiscardOpen(false);
				if (signOutAnswer.current) {
					const answer = signOutAnswer.current;
					signOutAnswer.current = undefined;
					answer(true);
				} else if (navigationBlocker.status === "blocked") {
					bypassBlock.current = true;
					navigationBlocker.proceed();
				} else {
					onDiscardInPlace();
				}
			},
		},
	};
}
