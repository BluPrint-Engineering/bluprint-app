import { createFileUploadSchema } from "@bluprint/shared";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { ImageUploadError, uploadImage } from "./uploadImage";

const PROJECT_ID = "0190a000-0000-7000-8000-000000000001";
const STORAGE = "http://localhost:8333/bluprint";
const UUID_V7 =
	/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ONE_PIXEL_PNG_BASE64 =
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const ONE_PIXEL_PNG_BYTES = 70;

type Step = "link" | "send" | "confirm";

type Recorded = { step: Step; url: string; init: RequestInit | undefined };

function png(): Blob {
	const bytes = Uint8Array.from(atob(ONE_PIXEL_PNG_BASE64), (c) =>
		c.charCodeAt(0),
	);
	return new Blob([bytes], { type: "image/png" });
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

const transientFailures: Record<Step, () => Promise<Response>> = {
	link: () =>
		Promise.resolve(new Response("<html>Bad Gateway</html>", { status: 502 })),
	send: () => Promise.reject(new TypeError("Load failed")),
	confirm: () => Promise.resolve(problem(409, "FILE_NOT_UPLOADED")),
};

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
			if (step === "link") {
				const { id } = linkBody(requests.at(-1));
				const uploadUrl = options.alreadyConfirmed ? null : uploadUrlFor(id);
				return Promise.resolve(json({ id, uploadUrl }, 201));
			}
			const id = url.split("/").at(-2);
			return Promise.resolve(
				json(
					{
						id,
						purpose: "plan",
						contentType: "image/png",
						size: ONE_PIXEL_PNG_BYTES,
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

async function failureOf(promise: Promise<unknown>): Promise<ImageUploadError> {
	const error = await promise.catch((e: unknown) => e);
	if (!(error instanceof ImageUploadError)) {
		throw new Error(`Expected an ImageUploadError, got ${String(error)}`);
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

	test("sends to storage without cookies and with the signed content type", async () => {
		const requests = fakeServer();
		const image = png();

		await uploadImage({ projectId: PROJECT_ID, purpose: "plan", image });

		const send = requests.find((r) => r.step === "send");
		expect(send?.init?.credentials).toBe("omit");
		expect(new Headers(send?.init?.headers).get("content-type")).toBe(
			"image/png",
		);
		expect(send?.init?.body).toBe(image);
	});

	test.each<Step>(["link", "send", "confirm"])(
		"a failure at the %s step rejects with the file id, and the retry uses that id",
		async (step) => {
			const requests = fakeServer({
				fail: { step, answer: transientFailures[step] },
			});
			const image = png();

			const error = await failureOf(
				uploadImage({ projectId: PROJECT_ID, purpose: "plan", image }),
			);
			const firstId = linkBody(requests[0]).id;
			expect(error.fileId).toBe(firstId);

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

	test("keeps the API's problem code on the error, for the screen to translate", async () => {
		fakeServer({
			fail: {
				step: "confirm",
				answer: () => Promise.resolve(problem(400, "FILE_INVALID")),
			},
		});

		const error = await failureOf(
			uploadImage({ projectId: PROJECT_ID, purpose: "plan", image: png() }),
		);

		expect(error.cause).toBeInstanceOf(ApiError);
		expect(error.cause instanceof ApiError && error.cause.problem?.code).toBe(
			"FILE_INVALID",
		);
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
