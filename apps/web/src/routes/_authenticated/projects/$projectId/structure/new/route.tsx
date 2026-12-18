import { locationParamsSchema } from "@bluprint/shared";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { toast } from "sonner";
import { isProjectId, projectQueryOptions } from "@/features/projects/api";
import {
	readStructureDraft,
	StructureWizardPage,
	structureDraftKey,
} from "@/features/structure";
import {
	isBlankStructure,
	structureQueryOptions,
} from "@/features/structure/api/structure";

interface WizardSearch {
	tower?: string;
	step?: number | undefined;
	check?: string | undefined;
}

function towerParam(value: unknown): Pick<WizardSearch, "tower"> {
	return typeof value === "string" &&
		locationParamsSchema.shape.locationId.safeParse(value).success
		? { tower: value }
		: {};
}

function stepParam(value: unknown): Pick<WizardSearch, "step"> {
	return {
		step:
			typeof value === "number" && Number.isInteger(value) && value >= 1
				? value
				: undefined,
	};
}

function checkParam(value: unknown): Pick<WizardSearch, "check"> {
	return {
		check: typeof value === "string" && value !== "" ? value : undefined,
	};
}

export const Route = createFileRoute(
	"/_authenticated/projects/$projectId/structure/new",
)({
	validateSearch: ({
		tower,
		step,
		check,
	}: Record<string, unknown>): WizardSearch => ({
		...towerParam(tower),
		...stepParam(step),
		...checkParam(check),
	}),
	loaderDeps: ({ search: { tower } }) => ({ tower }),
	beforeLoad: async ({ context, params, search, cause }) => {
		if (!isProjectId(params.projectId)) return;
		const key = structureDraftKey(
			context.session.user.id,
			params.projectId,
			search.tower,
		);
		const draft = readStructureDraft(key);
		const structure = await context.queryClient
			.query({
				...structureQueryOptions(params.projectId),
				staleTime: draft && cause === "enter" ? 0 : Infinity,
				retry: false,
			})
			.catch(() => null);
		if (!structure) return;
		const adding = search.tower !== undefined;
		const ok = adding
			? structure.towers.some(({ id }) => id === search.tower)
			: isBlankStructure(structure);
		if (!ok) {
			if (draft?.attempt) return;
			if (draft) {
				const project = await context.queryClient
					.query({
						...projectQueryOptions(params.projectId),
						staleTime: 0,
						retry: false,
					})
					.catch(() => undefined);
				if (project?.status === "delivered") return;
				localStorage.removeItem(key);
				toast.info(
					adding
						? "A torre não existe mais.\nO rascunho foi descartado."
						: "Esta obra já tem estrutura.\nO rascunho foi descartado.",
				);
			}
			throw redirect({ to: "/projects/$projectId", params, replace: true });
		}
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { projectId } = Route.useParams();
	const { tower } = Route.useSearch();
	return <StructureWizardPage projectId={projectId} towerId={tower} />;
}
