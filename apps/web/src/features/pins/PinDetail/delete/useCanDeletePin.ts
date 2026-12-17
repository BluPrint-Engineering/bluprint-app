import type { Pin } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { projectQueryOptions } from "@/features/projects/api";

export function useCanDeletePin(
	projectId: string,
	pin: Pick<Pin, "createdBy">,
) {
	const { session } = useRouteContext({ from: "/_authenticated" });
	const { data: role } = useQuery({
		...projectQueryOptions(projectId),
		select: (project) => project.role,
	});
	if (role === undefined) return false;
	return role !== "assistant" || pin.createdBy === session.user.id;
}
