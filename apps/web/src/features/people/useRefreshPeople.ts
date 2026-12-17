import { useQueryClient } from "@tanstack/react-query";
import { organizationInvitationsQueryOptions } from "@/features/invitations";
import { peopleQueryOptions } from "./api";

export function useRefreshPeople() {
	const queryClient = useQueryClient();
	return () => {
		void queryClient.invalidateQueries({
			queryKey: peopleQueryOptions.queryKey,
		});
		void queryClient.invalidateQueries({
			queryKey: organizationInvitationsQueryOptions.queryKey,
		});
	};
}
