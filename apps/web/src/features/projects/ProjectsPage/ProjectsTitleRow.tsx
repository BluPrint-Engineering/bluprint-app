import { Link } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { NewProjectAction } from "./NewProjectAction";

function PeopleButton() {
	return (
		<Button asChild variant="outline">
			<Link to="/people">
				<Users className="size-5" aria-hidden="true" />
				Pessoas
			</Link>
		</Button>
	);
}

export function ProjectsTitleRow({
	total,
	counting,
	newProject,
	people,
}: {
	total: number | undefined;
	counting: boolean;
	newProject: boolean;
	people: boolean;
}) {
	const desktop = useIsDesktop();
	return (
		<div className="flex min-h-(--tap-min) min-w-0 items-baseline gap-(--space-3)">
			<h1 className="text-2xl leading-tight font-semibold tracking-tight md:text-3xl">
				Obras
			</h1>
			{total !== undefined && total > 0 ? (
				<span className="text-base text-muted-foreground tabular-nums">
					{total === 1 ? "1 obra" : `${total} obras`}
				</span>
			) : (
				total === undefined &&
				counting && <Skeleton className="h-4.5 w-16 self-center" />
			)}
			{(people || (newProject && desktop)) && (
				<div className="ml-auto flex items-center gap-(--space-4) self-center">
					{people && <PeopleButton />}
					{newProject && desktop && <NewProjectAction placement="title" />}
				</div>
			)}
		</div>
	);
}
