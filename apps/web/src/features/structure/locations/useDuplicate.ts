import { LOCATION_NOT_FOUND, LOCATION_PARENT_INVALID } from "@bluprint/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { uuidV7 } from "@/lib/uuidV7";
import { availableUnitsOf, isProjectDelivered } from "../../projects/api";
import { namesTakenOf } from "../api/errors";
import { useDuplicateLocationMutation } from "../api/structure";
import { buildDuplicate } from "./buildDuplicate";
import {
	assertCopyMatches,
	type DuplicateSource,
	StaleCopyError,
	sourceName,
} from "./duplicate";
import { locationOf } from "./duplicateDrafts";
import { duplicatedToast, duplicateGoneText } from "./duplicateText";

const DUPLICATE_FAILED =
	"Não foi possível duplicar.\nConfira sua conexão e tente de novo.";

const DUPLICATE_STALE =
	"Outra pessoa mudou as unidades ou áreas comuns enquanto você duplicava.\nA estrutura foi atualizada: confira e tente de novo.";

const DUPLICATE_REFUSED =
	"A estrutura mudou enquanto você duplicava.\nRecarregue a página e tente de novo.";

function readDuplicateError(
	source: DuplicateSource,
	isError: boolean,
	error: unknown,
) {
	const taken = namesTakenOf(error);
	const failed =
		isError && taken === undefined && availableUnitsOf(error) === undefined;
	const failure = error instanceof ApiError ? error : undefined;
	const gone =
		failure?.problem?.code === LOCATION_NOT_FOUND ||
		failure?.problem?.code === LOCATION_PARENT_INVALID;
	const refused = failure?.status === 400;
	const failureText = !failed
		? undefined
		: gone
			? duplicateGoneText(source.type, sourceName(source))
			: error instanceof StaleCopyError
				? DUPLICATE_STALE
				: refused
					? DUPLICATE_REFUSED
					: DUPLICATE_FAILED;
	return { taken, gone, failureText };
}

export function useDuplicate(
	projectId: string,
	source: DuplicateSource,
	onDone: () => void,
) {
	const duplicate = useDuplicateLocationMutation(projectId);
	const ids = useRef(new Map<string, string>());
	const queryClient = useQueryClient();

	const { taken, gone, failureText } = readDuplicateError(
		source,
		duplicate.isError,
		duplicate.error,
	);

	useEffect(() => {
		if (!gone) return;
		return () => {
			void queryClient.invalidateQueries({
				queryKey: ["structure", projectId],
			});
		};
	}, [gone, queryClient, projectId]);

	function idFor(key: string) {
		let id = ids.current.get(key);
		if (!id) {
			id = uuidV7();
			ids.current.set(key, id);
		}
		return id;
	}

	function submit(finalName: string) {
		duplicate.mutate(
			{
				locationId: locationOf(source),
				name: finalName,
				build: (below) => {
					assertCopyMatches(source, below);
					return buildDuplicate(source, finalName, below, idFor);
				},
			},
			{
				onSuccess: () => {
					toast.success(duplicatedToast(source.type, finalName));
					onDone();
				},
				onError: (failure) => {
					if (isProjectDelivered(failure)) onDone();
					if (failure instanceof StaleCopyError) {
						void queryClient.invalidateQueries({
							queryKey: ["structure", projectId],
						});
					}
				},
			},
		);
	}

	return { duplicate, taken, failureText, submit };
}
