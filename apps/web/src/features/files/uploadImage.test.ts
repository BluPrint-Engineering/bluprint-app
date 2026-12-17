import { createFileUploadSchema } from "@bluprint/shared";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "@/lib/api";
import {
	type ImageUploadFailure,
	isImageUploadFailure,
	uploadImage,
} from "./uploadImage";

const PROJECT_ID = "0190a000-0000-7000-8000-000000000001";
const STORAGE = "http://localhost:8333/bluprint";
const UUID_V7 =
	/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ONE_PIXEL_PNG_BASE64 =
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const ONE_PIXEL_PNG_BYTES = 70;
const ONE_PIXEL_JPEG_BASE64 =
	"/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAAaADAAQAAAABAAAAAQAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgAAQABAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMAAgICAgICAwICAwQDAwMEBQQEBAQFBwUFBQUFBwgHBwcHBwcICAgICAgICAoKCgoKCgsLCwsLDQ0NDQ0NDQ0NDf/bAEMBAgICAwMDBgMDBg0JBwkNDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDQ0NDf/dAAQAAf/aAAwDAQACEQMRAD8A+mKKKK/Kz/QA/9k=";

type Step = "link" | "send" | "confirm";

type Recorded = { step: Step; url: string; init: RequestInit | undefined };

function imageFrom(base64: string, type: string): Blob {
	const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
	return new Blob([bytes], { type });
}

function png(): Blob {
	return imageFrom(ONE_PIXEL_PNG_BASE64, "image/png");
}

function jpeg(): Blob {
	return imageFrom(ONE_PIXEL_JPEG_BASE64, "image/jpeg");
}

function uploadUrlFor(fileId: string) {
	return `${STORAGE}/uploads/${PROJECT_ID}/${fileId}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=300&X-Amz-SignedHeaders=content-type%3Bhost&X-Amz-Signature=3f1c`;
}

function json(body: unknown, status: number) {
	return new Response(JSON.stringify(body), { status });
}

function problem(status: number, code: string) {
	return json({ type: "about:blank", title: "Error", status, code }, status);
}

function stepOf(url: string): Step {
	if (url.startsWith(STORAGE)) return "send";
	return url.endsWith("/confirm") ? "confirm" : "link";
}

function linkBody(request: Recorded | undefined) {
	return createFileUploadSchema.parse(JSON.parse(String(request?.init?.body)));
}

function fakeServer(
	options: {
		fail?: { step: Step; answer: () => Promise<Response> };
		alreadyConfirmed?: boolean;
	} = {},
) {
	const requests: Recorded[] = [];
	let failure = options.fail;
	vi.stubGlobal(
		"fetch",
		vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
			const url = String(input);
			const step = stepOf(url);
			requests.push({ step, url, init });
			if (failure?.step === step) {
				const { answer } = failure;
				failure = undefined;
				return answer();
			}
			if (step === "send") return Promise.resolve(new Response(null));
			const link = linkBody(requests.find((r) => r.step === "link"));
			if (step === "link") {
				const uploadUrl = options.alreadyConfirmed
					? null
					: uploadUrlFor(link.id);
				return Promise.resolve(json({ id: link.id, uploadUrl }, 201));
			}
			const { purpose, contentType, size } = link;
			return Promise.resolve(
				json(
					{
						id: url.split("/").at(-2),
						purpose,
						contentType,
						size,
						width: 1,
						height: 1,
					},
					200,
				),
			);
		}),
	);
	return requests;
}

async function failureOf(
	promise: Promise<unknown>,
): Promise<ImageUploadFailure> {
	const error = await promise.catch((e: unknown) => e);
	if (!isImageUploadFailure(error)) {
		throw new Error(`Expected an image upload failure, got ${String(error)}`);
	}
	return error;
}

describe("uploadImage", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("asks for the link, sends the image straight to storage, then confirms", async () => {
		const requests = fakeServer();

		const id = await uploadImage({
			projectId: PROJECT_ID,
			purpose: "plan",
			image: png(),
		});

		expect(id).toMatch(UUID_V7);
		expect(requests.map((r) => `${r.init?.method} ${r.url}`)).toEqual([
			`POST /api/projects/${PROJECT_ID}/files`,
			`PUT ${uploadUrlFor(id)}`,
			`POST /api/projects/${PROJECT_ID}/files/${id}/confirm`,
		]);
		expect(linkBody(requests[0])).toEqual({
			id,
			purpose: "plan",
			contentType: "image/png",
			size: ONE_PIXEL_PNG_BYTES,
		});
	});

	test.each([
		{ kind: "PNG plan", purpose: "plan", image: png, type: "image/png" },
		{
			kind: "JPEG pin photo",
			purpose: "pin_photo",
			image: jpeg,
			type: "image/jpeg",
		},
	] as const)(
		"sends a $kind to storage without cookies and with the content type its link signed",
		async ({ purpose, image, type }) => {
			const requests = fakeServer();
			const file = image();

			await uploadImage({ projectId: PROJECT_ID, purpose, image: file });

			expect(linkBody(requests[0]).contentType).toBe(type);
			const send = requests.find((r) => r.step === "send");
			expect(send?.init?.credentials).toBe("omit");
			expect(new Headers(send?.init?.headers).get("content-type")).toBe(type);
			expect(send?.init?.body).toBe(file);
		},
	);

	test.each([
		{
			failure: "an expired session refusing the link",
			step: "link",
			answer: () => Promise.resolve(problem(401, "UNAUTHORIZED")),
			api: { status: 401, code: "UNAUTHORIZED" },
		},
		{
			failure: "the network dropping the upload",
			step: "send",
			answer: () => Promise.reject(new TypeError("Load failed")),
			api: undefined,
		},
		{
			failure: "storage refusing the upload",
			step: "send",
			answer: () =>
				Promise.resolve(
					new Response("<Error><Code>AccessDenied</Code></Error>", {
						status: 403,
					}),
				),
			api: undefined,
		},
		{
			failure: "the confirm finding no upload yet",
			step: "confirm",
			answer: () => Promise.resolve(problem(409, "FILE_NOT_UPLOADED")),
			api: { status: 409, code: "FILE_NOT_UPLOADED" },
		},
	] as const)(
		"after $failure, it rejects with the file id and the retry reuses that id",
		async ({ step, answer, api }) => {
			const requests = fakeServer({ fail: { step, answer } });
			const image = png();

			const error = await failureOf(
				uploadImage({ projectId: PROJECT_ID, purpose: "plan", image }),
			);
			const firstId = linkBody(requests[0]).id;
			expect(error.fileId).toBe(firstId);
			expect(requests.at(-1)?.step).toBe(step);
			expect(error instanceof ApiError && error.status).toBe(
				api?.status ?? false,
			);
			expect(error instanceof ApiError && error.problem?.code).toBe(
				api?.code ?? false,
			);

			const id = await uploadImage({
				projectId: PROJECT_ID,
				purpose: "plan",
				image,
				fileId: error.fileId,
			});

			expect(id).toBe(firstId);
			expect(
				requests.filter((r) => r.step === "link").map((r) => linkBody(r).id),
			).toEqual([firstId, firstId]);
			expect(requests.at(-1)?.url).toBe(
				`/api/projects/${PROJECT_ID}/files/${firstId}/confirm`,
			);
		},
	);

	test("an image of a type storage does not take rejects with a file id before any request", async () => {
		const requests = fakeServer();

		const error = await failureOf(
			uploadImage({
				projectId: PROJECT_ID,
				purpose: "pin_photo",
				image: new Blob(["ftypheic"], { type: "image/heic" }),
			}),
		);

		expect(error.fileId).toMatch(UUID_V7);
		expect(requests).toEqual([]);
	});

	test("a retry after a confirm whose answer was lost skips the upload and confirms", async () => {
		const fileId = "0190a000-0000-7000-8000-00000000f11e";
		const requests = fakeServer({ alreadyConfirmed: true });

		const id = await uploadImage({
			projectId: PROJECT_ID,
			purpose: "plan",
			image: png(),
			fileId,
		});

		expect(id).toBe(fileId);
		expect(requests.map((r) => r.step)).toEqual(["link", "confirm"]);
	});
});
