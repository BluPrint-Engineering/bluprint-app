import type { Person } from "@bluprint/shared";
import { Building2 } from "lucide-react";
import { useId } from "react";
import { LIST_CARD } from "../../components/listCard";
import { SectionHeading } from "../../components/SectionHeading";
import { ALL_PROJECTS, projectCountText, ROLE_LABELS } from "../../peopleText";
import { PersonAddProject } from "./PersonAddProject";
import { ProjectRow } from "./ProjectRow";
import { useTeamActions } from "./useTeamActions";

function AdminProjects() {
	return (
		<div className={LIST_CARD}>
			<div className="flex min-h-16 items-center gap-(--space-3) px-(--space-4) py-(--space-2)">
				<span
					aria-hidden="true"
					className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
				>
					<Building2 className="size-4.5" />
				</span>
				<span className="grid min-w-0 flex-1 gap-0.5">
					<span className="text-base font-medium">{ALL_PROJECTS}</span>
					<span className="text-sm text-muted-foreground">
						{ROLE_LABELS.admin}
					</span>
				</span>
			</div>
		</div>
	);
}

export function PersonProjects({ person }: { person: Person }) {
	const headingId = useId();
	const team = useTeamActions(person);
	const admin = person.role === "admin";
	const count = person.projects.length;

	return (
		<section aria-labelledby={headingId} className="grid gap-(--space-3)">
			<SectionHeading
				id={headingId}
				title="Obras"
				count={
					admin ? undefined : { value: count, label: projectCountText(count) }
				}
			/>
			{admin && <AdminProjects />}
			{!admin && count === 0 && (
				<p className="text-sm text-muted-foreground">Sem obra.</p>
			)}
			{!admin && count > 0 && (
				<ul className={LIST_CARD}>
					{person.projects.map((project) => (
						<ProjectRow
							key={project.projectId}
							personName={person.name}
							project={project}
							onRole={(role) => team.setRole(project, role)}
							onRemove={() => team.remove(project)}
						/>
					))}
				</ul>
			)}
			{person.role !== "admin" && (
				<PersonAddProject
					key={person.userId}
					userId={person.userId}
					name={person.name}
					role={person.role}
					image={person.image}
				/>
			)}
		</section>
	);
}
