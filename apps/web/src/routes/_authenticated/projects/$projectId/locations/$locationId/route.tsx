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
	loader: ({ context: { queryClient }, params, location, abortController }) => {
		preloadLocationPage(queryClient, {
			...params,
			search: readLocationSearch(location.search),
			// the router aborts it once this location's match is dropped, as the person leaves
			left: abortController.signal,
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
