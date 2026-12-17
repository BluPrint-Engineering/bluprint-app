import { type ReactNode, useRef } from "react";
import { useBottomBarHeight } from "@/lib/useBottomBarHeight";

export function BottomBar({ children }: { children: ReactNode }) {
	const bar = useRef<HTMLDivElement>(null);
	useBottomBarHeight(bar);
	return (
		<div
			ref={bar}
			className="fixed inset-x-0 bottom-0 z-30 flex gap-(--space-2) border-t border-border bg-background px-(--page-pad) pt-(--space-3) pb-[max(var(--space-3),env(safe-area-inset-bottom))]"
		>
			{children}
		</div>
	);
}
