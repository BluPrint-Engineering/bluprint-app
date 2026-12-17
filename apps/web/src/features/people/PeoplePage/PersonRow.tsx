import type { PersonListItem } from "@bluprint/shared";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { initialsOf } from "@/utils/initialsOf";
import { ALL_PROJECTS, projectCountText, ROLE_LABELS } from "../peopleText";

const ROW =
	"flex min-h-16 items-center gap-(--space-3) px-(--space-4) py-(--space-2)";

function projectsText(
	projects: PersonListItem["projects"],
	desktop: boolean,
): string {
	if (!desktop || projects.length === 0) {
		return projectCountText(projects.length);
	}
	return projects.map(({ name }) => name).join(", ");
}

export function PersonRow({
	person,
	viewer,
	desktop,
}: {
	person: PersonListItem;
	viewer: boolean;
	desktop: boolean;
}) {
	const admin = person.role === "admin";
	const meta = admin
		? ALL_PROJECTS
		: `${ROLE_LABELS[person.role]} · ${projectsText(person.projects, desktop)}`;
	const content = (
		<>
			<Avatar>
				<AvatarFallback>{initialsOf(person.name)}</AvatarFallback>
			</Avatar>
			<span className="grid min-w-0 flex-1 gap-0.5">
				<span className="flex flex-wrap items-center gap-x-(--space-2) gap-y-0.5">
					<span className="text-base font-medium [overflow-wrap:anywhere]">
						{person.name}
					</span>
					{viewer && <Badge variant="outline">Você</Badge>}
					{!viewer && admin && <Badge variant="neutral">Admin</Badge>}
				</span>
				<span className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
					{meta}
				</span>
			</span>
		</>
	);

	return (
		<li className="border-t border-border first:border-t-0">
			{viewer ? (
				<div className={ROW}>{content}</div>
			) : (
				<Link
					to="/people/$personId"
					params={{ personId: person.userId }}
					className={`${ROW} outline-none hover:bg-muted focus-visible:shadow-[inset_0_0_0_2px_var(--ring)]`}
				>
					{content}
					<ChevronRight
						aria-hidden="true"
						className="size-5 shrink-0 text-muted-foreground"
					/>
				</Link>
			)}
		</li>
	);
}
