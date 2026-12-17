import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { teamQueryOptions } from "@/features/team/api";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/utils/initialsOf";
import { plural } from "./plural";

const MAX_FACES = 3;
const RING = "shadow-[0_0_0_2px_var(--background)]";

export function TeamFaces({ projectId }: { projectId: string }) {
	const { data } = useQuery(teamQueryOptions(projectId));
	if (!data) return null;

	const people = [...data.members, ...data.admins];
	const faces = people.slice(0, MAX_FACES);
	const rest = people.length - faces.length;

	return (
		<Link
			to="/projects/$projectId/team"
			params={{ projectId }}
			aria-label={`Equipe: ${people.length} ${plural(people.length, "pessoa", "pessoas")}`}
			className="-my-1.5 inline-flex min-h-(--tap-min) items-center gap-(--space-2) rounded-full border border-input bg-background py-0 pr-(--space-3) pl-(--space-1) text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:shadow-(--shadow-focus) focus-visible:outline-none"
		>
			<span aria-hidden="true" className="inline-flex">
				{faces.map((person, index) => (
					<Avatar
						key={person.userId}
						size="sm"
						className={cn(RING, index > 0 && "-ml-1")}
					>
						<AvatarFallback>{initialsOf(person.name)}</AvatarFallback>
					</Avatar>
				))}
				{rest > 0 && (
					<span
						className={cn(
							RING,
							"-ml-1 inline-grid h-7 min-w-7 place-items-center rounded-full bg-muted px-1.5 text-xs font-semibold tabular-nums",
						)}
					>
						+{rest}
					</span>
				)}
			</span>
			Equipe
		</Link>
	);
}
