const INT_SPEC_TIMEOUT_MS = 30_000;

if (expect.getState().testPath?.endsWith(".int-spec.ts")) {
	jest.setTimeout(INT_SPEC_TIMEOUT_MS);
}
