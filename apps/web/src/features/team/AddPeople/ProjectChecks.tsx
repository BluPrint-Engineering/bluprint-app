import type { TeamAdditionProject } from "@bluprint/shared";
import { useId } from "react";
import { CheckRow } from "@/components/CheckRow";
import { HelpTip } from "@/components/HelpTip";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
	NO_PROJECT,
	PROJECTS,
	PROJECTS_FAILED,
	PROJECTS_HELP,
	PROJECTS_LOADING,
	PROJECTS_OPTIONAL,
	RETRY,
} from "./addPeopleText";
import { FormFieldError } from "./FormFieldError";

export type ProjectsReading =
	| { kind: "loading" }
	| { kind: "failed"; retry: () => void }
	| { kind: "ready"; projects: readonly TeamAdditionProject[] };

function Reading({
	reading,
}: {
	reading: Exclude<ProjectsReading, { kind: "ready" }>;
}) {
	if (reading.kind === "loading") {
		return (
			<div
				role="status"
				aria-label={PROJECTS_LOADING}
				className="grid gap-(--space-2)"
			>
				<Skeleton aria-hidden className="h-14 w-full" />
				<Skeleton aria-hidden className="h-14 w-full" />
			</div>
		);
	}
	return (
		<div className="grid gap-(--space-3)">
			<p className="text-sm text-pretty text-muted-foreground">
				<TextLines>{PROJECTS_FAILED}</TextLines>
			</p>
			<Button
				type="button"
				variant="outline"
				className="justify-self-start"
				onClick={reading.retry}
			>
				{RETRY}
			</Button>
		</div>
	);
}

export function ProjectChecks({
	reading,
	marked,
	missing,
	fixedRole,
	disabled,
	onToggle,
}: {
	reading: ProjectsReading;
	marked: ReadonlySet<string>;
	missing: boolean;
	fixedRole: boolean;
	disabled: boolean;
	onToggle: (project: TeamAdditionProject, checked: boolean) => void;
}) {
	const errorId = useId();
	return (
		<div className="grid gap-(--space-3)">
			<HelpTip
				section={PROJECTS}
				title={
					<h3 className="text-sm font-medium">
						{PROJECTS}
						{!fixedRole && (
							<>
								{" "}
								<span className="ml-1 font-normal text-muted-foreground">
									{PROJECTS_OPTIONAL}
								</span>
							</>
						)}
					</h3>
				}
			>
				{fixedRole ? PROJECTS_HELP.manager : PROJECTS_HELP.admin}
			</HelpTip>
			{reading.kind === "ready" ? (
				<ul
					aria-label={PROJECTS}
					aria-describedby={missing ? errorId : undefined}
					className={cn(
						"overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)",
						missing &&
							"shadow-[inset_0_0_0_1px_var(--destructive),var(--ring-hairline)]",
					)}
				>
					{reading.projects.map((project) => (
						<CheckRow
							key={project.id}
							checked={marked.has(project.id)}
							disabled={disabled}
							onCheckedChange={(checked) => onToggle(project, checked)}
						>
							{project.name}
						</CheckRow>
					))}
				</ul>
			) : (
				<Reading reading={reading} />
			)}
			{missing && <FormFieldError id={errorId}>{NO_PROJECT}</FormFieldError>}
		</div>
	);
}
