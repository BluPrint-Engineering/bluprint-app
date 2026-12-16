import type { Contractor, Discipline, ProjectSummary } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { LoadFailure } from "@/components/LoadFailure";
import { NotFound } from "@/components/NotFound";
import { PageMain } from "@/components/PageBand";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
	isProjectId,
	isProjectNotFound,
	projectQueryOptions,
} from "@/features/projects/api";
import { disciplinesQueryOptions } from "@/features/structure";
import { type FirstLoad, firstLoadState } from "@/lib/firstLoadState";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { contractorsQueryOptions } from "../api";
import { ContractorList } from "./ContractorList";
import { ContractorsHeader } from "./ContractorsHeader";
import { NEW_CONTRACTOR } from "./contractorsText";
import { DeactivateDialog } from "./DeactivateDialog";
import { ContractorFormDialog } from "./form/ContractorFormDialog";
import { useContractorsScreen } from "./useContractorsScreen";

function ContractorsView({
	project,
	contractors,
	disciplines,
}: {
	project: ProjectSummary;
	contractors: readonly Contractor[];
	disciplines: readonly Discipline[];
}) {
	const desktop = useIsDesktop();
	const screen = useContractorsScreen(project.id, contractors);
	const editable = project.status === "active";
	const createButton = editable && desktop && (
		<Button
			ref={screen.focus.create}
			type="button"
			size="lg"
			onClick={screen.openCreate}
		>
			<Plus aria-hidden="true" />
			{NEW_CONTRACTOR}
		</Button>
	);

	return (
		<>
			<ContractorsHeader
				projectId={project.id}
				projectName={project.name}
				locked={!editable}
				action={createButton}
			/>
			<PageMain>
				<ContractorList
					contractors={contractors}
					disciplines={disciplines}
					actionsOf={editable ? screen.actionsOf : () => undefined}
					onCreate={editable && !desktop ? screen.openCreate : undefined}
					createRef={screen.focus.create}
				/>
			</PageMain>
			{editable && screen.form && (
				<ContractorFormDialog
					projectId={project.id}
					target={screen.form}
					contractors={contractors}
					disciplines={disciplines}
					onClose={screen.closeForm}
					returnFocus={() => screen.form && screen.formOpener(screen.form)}
				/>
			)}
			{editable && screen.deactivating && (
				<DeactivateDialog
					contractor={screen.deactivating}
					pending={screen.deactivation.pending}
					failed={screen.deactivation.failed}
					onConfirm={screen.confirmDeactivate}
					onClose={screen.closeDeactivate}
					returnFocus={() =>
						screen.deactivating && screen.focus.menu(screen.deactivating.id)
					}
				/>
			)}
		</>
	);
}

function ContractorsLoad({
	projectId,
	projectName,
	queries,
}: {
	projectId: string;
	projectName: string | undefined;
	queries: (FirstLoad & { data: unknown })[];
}) {
	const waiting = queries.filter(({ data }) => !data);
	const failed = waiting.some((query) => firstLoadState(query) === "failed");
	const offline = waiting.some((query) => firstLoadState(query) === "offline");
	return (
		<>
			<ContractorsHeader projectId={projectId} projectName={projectName} />
			<PageMain>
				{failed || offline ? (
					<LoadFailure
						state={failed ? "failed" : "offline"}
						title="Não foi possível carregar as empresas"
						onRetry={() => {
							for (const query of waiting) void query.refetch();
						}}
					/>
				) : (
					<div
						role="status"
						aria-label="Carregando empresas"
						className="grid max-w-176 gap-(--space-3)"
					>
						<Skeleton aria-hidden className="h-7 w-24" />
						<Skeleton aria-hidden className="h-48 w-full rounded-xl" />
					</div>
				)}
			</PageMain>
		</>
	);
}

export function ContractorsPage({ projectId }: { projectId: string }) {
	const valid = isProjectId(projectId);
	const project = useQuery({
		...projectQueryOptions(projectId),
		enabled: valid,
	});
	const contractors = useQuery({
		...contractorsQueryOptions(projectId),
		enabled: valid,
	});
	const disciplines = useQuery({
		...disciplinesQueryOptions(projectId),
		enabled: valid,
	});
	const queries = [project, contractors, disciplines];

	if (!valid || queries.some(({ error }) => isProjectNotFound(error))) {
		return <NotFound variant="project" />;
	}
	if (project.data && contractors.data && disciplines.data) {
		return (
			<ContractorsView
				project={project.data}
				contractors={contractors.data.items}
				disciplines={disciplines.data.items}
			/>
		);
	}
	return (
		<ContractorsLoad
			projectId={projectId}
			projectName={project.data?.name}
			queries={queries}
		/>
	);
}
