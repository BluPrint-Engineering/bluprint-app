import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { UploadPlanPage } from "@/features/plans";

interface UploadPlanSearch {
	location?: string | undefined;
	discipline?: string | undefined;
}

function idParam(value: unknown): string | undefined {
	const parsed = z.uuid().safeParse(value);
	return parsed.success ? parsed.data : undefined;
}

export const Route = createFileRoute(
	"/_authenticated/projects/$projectId/plans/new",
)({
	validateSearch: ({
		location,
		discipline,
	}: Record<string, unknown>): UploadPlanSearch => ({
		location: idParam(location),
		discipline: idParam(discipline),
	}),
	component: RouteComponent,
});

function RouteComponent() {
	const { projectId } = Route.useParams();
	const { location, discipline } = Route.useSearch();
	return (
		<UploadPlanPage
			projectId={projectId}
			locationId={location}
			disciplineId={discipline}
		/>
	);
}
