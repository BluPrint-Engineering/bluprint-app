import type { ReactNode } from "react";

export function RoomList({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) {
	return (
		<ul
			aria-label={label}
			className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)"
		>
			{children}
		</ul>
	);
}
