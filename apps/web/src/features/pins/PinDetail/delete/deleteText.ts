export const DELETE_FORBIDDEN = "Só o autor ou o gerente exclui este pin.";
export const DELETE_FAILED =
	"Não foi possível excluir o pin.\nConfira sua conexão e tente de novo.";
export const COUNT_FAILED = "As fotos e os comentários do pin saem junto.";

function counted(count: number, one: string, many: string) {
	return `${count} ${count === 1 ? one : many}`;
}

export function leavesWithText(photos: number, comments: number) {
	const parts = [
		...(photos > 0 ? [counted(photos, "foto", "fotos")] : []),
		...(comments > 0 ? [counted(comments, "comentário", "comentários")] : []),
	];
	if (parts.length === 0) return "Não dá para desfazer.";
	const verb = photos + comments === 1 ? "sai" : "saem";
	return `${parts.join(" e ")} ${verb} junto.`;
}
