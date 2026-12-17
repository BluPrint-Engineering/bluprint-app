import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function PlanUploadLink({
	projectId,
	locationId,
	disciplineId,
	children,
	...props
}: {
	projectId: string;
	locationId: string;
	disciplineId?: string;
	children: ReactNode;
	className?: string;
	"aria-label"?: string;
}) {
	return (
		<Link
			to="/projects/$projectId/plans/new"
			params={{ projectId }}
			search={{ location: locationId, discipline: disciplineId }}
			{...props}
		>
			{children}
		</Link>
	);
}
