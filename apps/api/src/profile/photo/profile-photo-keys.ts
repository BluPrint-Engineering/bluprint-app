const IMAGE_PREFIX = "/api/profile-photos/";
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const IMAGE_PATTERN = new RegExp(`^${IMAGE_PREFIX}(${UUID})$`);

export function uploadKey(userId: string): string {
	return `uploads/profile-photos/${userId}`;
}

export function photoKey(photoId: string): string {
	return `profile-photos/${photoId}`;
}

export function imageOf(photoId: string): string {
	return `${IMAGE_PREFIX}${photoId}`;
}

export function photoIdOf(image: string | null | undefined): string | null {
	return image?.match(IMAGE_PATTERN)?.[1] ?? null;
}
