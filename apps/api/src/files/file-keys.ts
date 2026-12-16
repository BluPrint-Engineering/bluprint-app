interface FileRef {
	projectId: string;
	id: string;
}

export function confirmedKey({ projectId, id }: FileRef): string {
	return `projects/${projectId}/files/${id}`;
}

export function uploadKey({ projectId, id }: FileRef): string {
	return `uploads/${projectId}/${id}`;
}
