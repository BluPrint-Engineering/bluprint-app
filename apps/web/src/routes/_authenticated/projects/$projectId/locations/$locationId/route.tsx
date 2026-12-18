import { createFileRoute } from "@tanstack/react-router";
import {
	LocationPage,
	type LocationSearch,
	preloadLocationPage,
	readLocationSearch,
} from "@/features/structure";

export const Route = createFileRoute(
	"/_authenticated/projects/$projectId/locations/$locationId",
)({
	validateSearch: (search): LocationSearch => readLocationSearch(search),
	loader: ({ context: { queryClient }, params, location }) => {
		preloadLocationPage(queryClient, {
			...params,
			search: readLocationSearch(location.search),
		});
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { projectId, locationId } = Route.useParams();
	const search = Route.useSearch();
	return (
		<LocationPage
			projectId={projectId}
			locationId={locationId}
			search={search}
		/>
	);
}
