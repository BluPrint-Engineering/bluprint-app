import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import type { UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { uuidV7 } from "@/lib/uuidV7";
import { organizationUnitsQueryOptions } from "../../account/api";
import { availableUnitsOf, useCreateProjectMutation } from "../api";
import { plural } from "../components/plural";
import type { NewProjectFormValues } from "./newProjectForm";

function availableMessage(available: number) {
	const left = plural(
		available,
		"Agora só resta 1 unidade livre.",
		`Agora só restam ${available} unidades livres.`,
	);
	return `${left}\nAjuste a reserva e tente de novo.`;
}

export function useCreateProjectSubmit(
	setError: UseFormSetError<NewProjectFormValues>,
) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const create = useCreateProjectMutation();
	const [projectId] = useState(uuidV7);
	const sending = useRef(false);

	function submit({ name, units: reserved }: NewProjectFormValues) {
		if (sending.current) return;
		sending.current = true;
		create.mutate(
			{ id: projectId, name, units: Number(reserved) },
			{
				onSuccess: (created) => {
					toast.success(`Obra “${created.name}” criada.`);
					void navigate({
						to: "/projects/$projectId/configuration",
						params: { projectId: created.id },
					});
				},
				onError: (error) => {
					const available = availableUnitsOf(error);
					if (available === undefined) return;
					queryClient.setQueryData(
						organizationUnitsQueryOptions.queryKey,
						(old) => old && { ...old, free: available },
					);
					void queryClient.invalidateQueries(organizationUnitsQueryOptions);
					if (available > 0) {
						setError("units", { message: availableMessage(available) });
					}
				},
				onSettled: () => {
					sending.current = false;
				},
			},
		);
	}

	return { create, submit };
}
