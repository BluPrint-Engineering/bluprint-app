import { nextId } from "./structureApi/ids";

const PROJECT = "0190a000-0000-7000-8000-000000000001";

export function planImageLink(
	fileId: string,
	signedAt = "20261214T170000Z",
): string {
	const day = signedAt.slice(0, 8);
	return `http://localhost:8333/bluprint/projects/${PROJECT}/files/${fileId}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=bluprint%2F${day}%2Fauto%2Fs3%2Faws4_request&X-Amz-Date=${signedAt}&X-Amz-Expires=3900&X-Amz-Signature=d95d896c7e8f1fb4e7fa4e5a83cc874a7a5e27dc7a738e928c65291553173cce&X-Amz-SignedHeaders=host&x-amz-checksum-mode=ENABLED&x-id=GetObject`;
}

export function planFile(fileId = nextId()) {
	return { fileId, imageUrl: planImageLink(fileId) };
}
