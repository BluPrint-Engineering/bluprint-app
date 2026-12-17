export class UnrotatableImage extends Error {
	constructor(reason: string) {
		super(reason);
		this.name = "UnrotatableImage";
	}
}
