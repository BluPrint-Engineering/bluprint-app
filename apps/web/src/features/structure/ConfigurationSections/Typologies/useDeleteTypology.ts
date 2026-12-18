import type { Typology } from "@bluprint/shared";
import { toast } from "sonner";
import { isTypologyInUse } from "../../api/errors";
import { useDeleteTypologyMutation } from "../../api/typologies";
import { deleteInUseText } from "./typologySaveText";

export function useDeleteTypology(projectId: string) {
	const remove = useDeleteTypologyMutation(projectId);
	return (typology: Typology) =>
		remove.mutate(typology.id, {
			onSuccess: () => toast.success(`${typology.name} excluída.`),
			onError: (failure) =>
				toast.error(
					isTypologyInUse(failure)
						? deleteInUseText(typology)
						: `Não foi possível excluir a ${typology.name}.\nConfira sua conexão e tente de novo.`,
				),
		});
}
