import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { organizationQueryOptions } from "../account/api";

export function useLeavePeople() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	return useCallback(async () => {
		await queryClient.invalidateQueries({
			queryKey: organizationQueryOptions.queryKey,
			exact: true,
		});
		await navigate({ to: "/projects", replace: true });
	}, [queryClient, navigate]);
}
