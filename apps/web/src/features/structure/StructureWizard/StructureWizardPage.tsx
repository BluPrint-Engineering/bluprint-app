import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useRouteContext, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { NotFound } from "@/components/NotFound";
import { PageMain } from "@/components/PageBand";
import {
	isProjectId,
	isProjectNotFound,
	projectQueryOptions,
} from "../../projects/api";
import { structureQueryOptions } from "../api/structure";
import { typologiesQueryOptions } from "../api/typologies";
import { readStructureDraft, structureDraftKey } from "../structureDraftStore";
import { AddFloorsPage } from "./page/AddFloorsPage";
import { NewStructurePage } from "./page/NewStructurePage";
import { ProjectLoadPage } from "./page/ProjectLoadPage";
import { DeliveredBlock } from "./page/pageParts";
import { UnusableAttemptGate } from "./submit/UnusableAttemptGate";

interface WizardPageProps {
	projectId: string;
	towerId?: string | undefined;
}

export function StructureWizardPage({ projectId, towerId }: WizardPageProps) {
	const queryClient = useQueryClient();
	const router = useRouter();
	const [generation, setGeneration] = useState(0);
	async function reopen() {
		await Promise.all([
			queryClient.invalidateQueries({
				queryKey: projectQueryOptions(projectId).queryKey,
			}),
			queryClient.invalidateQueries({ queryKey: ["structure", projectId] }),
		]);
		await router.invalidate();
		setGeneration((current) => current + 1);
	}
	return (
		<WizardPage
			key={generation}
			projectId={projectId}
			towerId={towerId}
			onReopen={() => void reopen()}
		/>
	);
}

function WizardPage({
	projectId,
	towerId,
	onReopen,
}: WizardPageProps & { onReopen: () => void }) {
	const { session } = useRouteContext({ from: "/_authenticated" });
	const storageKey = structureDraftKey(session.user.id, projectId, towerId);
	const [stored] = useState(() => readStructureDraft(storageKey));
	const [attemptMissing, setAttemptMissing] = useState(false);
	const valid = isProjectId(projectId);
	const query = useQuery({ ...projectQueryOptions(projectId), enabled: valid });
	const extending = valid && towerId !== undefined;
	const structure = useQuery({
		...structureQueryOptions(projectId),
		enabled: extending,
	});
	const typologies = useQuery({
		...typologiesQueryOptions(projectId),
		enabled: extending,
	});
	useEffect(() => {
		if (
			query.data?.status === "delivered" &&
			(!stored?.attempt || attemptMissing)
		) {
			localStorage.removeItem(storageKey);
		}
	}, [query.data?.status, stored, attemptMissing, storageKey]);

	if (!valid || isProjectNotFound(query.error)) {
		return <NotFound variant="project" />;
	}

	const missingTower =
		towerId !== undefined &&
		structure.data !== undefined &&
		!structure.data.towers.some((tower) => tower.id === towerId);
	if (
		stored?.attempt &&
		!attemptMissing &&
		(towerId === undefined || structure.data !== undefined) &&
		(query.data?.status === "delivered" || missingTower)
	) {
		return (
			<PageMain>
				<UnusableAttemptGate
					projectId={projectId}
					towerId={towerId}
					towerName={
						(structure.data?.towers.length ?? 0) > 1
							? structure.data?.towers.find((tower) => tower.id === towerId)
									?.name
							: undefined
					}
					storageKey={storageKey}
					stored={stored}
					onReopen={onReopen}
					onMissing={() => {
						if (missingTower && query.data?.status !== "delivered")
							toast.info(
								"A torre não existe mais.\nO rascunho foi descartado.",
							);
						setAttemptMissing(true);
					}}
				/>
			</PageMain>
		);
	}

	if (missingTower && query.data?.status === "delivered")
		return (
			<PageMain>
				<DeliveredBlock projectId={projectId} />
			</PageMain>
		);

	if (missingTower && query.data?.status !== "delivered") {
		return (
			<Navigate to="/projects/$projectId" params={{ projectId }} replace />
		);
	}

	if (query.data && towerId !== undefined) {
		return (
			<AddFloorsPage
				project={query.data}
				towerId={towerId}
				queries={[structure, typologies]}
				onReopen={onReopen}
			/>
		);
	}

	if (query.data) {
		return <NewStructurePage project={query.data} onReopen={onReopen} />;
	}

	return <ProjectLoadPage query={query} />;
}
