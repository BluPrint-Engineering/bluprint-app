import type { FrameComponent } from "./jpeg-structure";
import { UnrotatableImage } from "./unrotatable";

export interface Grid {
	blocksX: number;
	blocksY: number;
	coefficients: Int16Array;
}

export interface Plane extends FrameComponent {
	grid: Grid;
}

export interface Picture {
	width: number;
	height: number;
	planes: Plane[];
}

const BLOCK = 64;

export function mcuSize(planes: Plane[]): { x: number; y: number } {
	return {
		x: 8 * Math.max(...planes.map(({ h }) => h)),
		y: 8 * Math.max(...planes.map(({ v }) => v)),
	};
}

export function newGrid(blocksX: number, blocksY: number): Grid {
	return {
		blocksX,
		blocksY,
		coefficients: new Int16Array(blocksX * blocksY * BLOCK),
	};
}

export function rotate(picture: Picture, quarterTurns: 1 | 2 | 3): Picture {
	if (quarterTurns === 2) return flipVertically(flipHorizontally(picture));
	const turned = transpose(picture);

	return quarterTurns === 1 ? flipHorizontally(turned) : flipVertically(turned);
}

function transpose({ width, height, planes }: Picture): Picture {
	return {
		width: height,
		height: width,
		planes: planes.map((plane) => {
			const { blocksX, blocksY, coefficients } = plane.grid;
			const grid = newGrid(blocksY, blocksX);
			for (let by = 0; by < blocksY; by++) {
				for (let bx = 0; bx < blocksX; bx++) {
					const from = (by * blocksX + bx) * BLOCK;
					const to = (bx * blocksY + by) * BLOCK;
					for (let row = 0; row < 8; row++) {
						for (let column = 0; column < 8; column++) {
							grid.coefficients[to + column * 8 + row] =
								coefficients[from + row * 8 + column]!;
						}
					}
				}
			}

			return { id: plane.id, h: plane.v, v: plane.h, grid };
		}),
	};
}

// A partial MCU at the flipped edge would land at the opposite edge with its padding in front of
// real pixels, so it is cut, as jpegtran does by default.
function flipHorizontally(picture: Picture): Picture {
	const mcu = mcuSize(picture.planes).x;
	const kept = Math.floor(picture.width / mcu);
	if (kept < 1)
		throw new UnrotatableImage("The photo is narrower than one block.");

	return {
		width: kept * mcu,
		height: picture.height,
		planes: picture.planes.map((plane) => {
			const { blocksX, blocksY, coefficients } = plane.grid;
			const columns = kept * plane.h;
			const grid = newGrid(columns, blocksY);
			for (let by = 0; by < blocksY; by++) {
				for (let bx = 0; bx < columns; bx++) {
					const from = (by * blocksX + bx) * BLOCK;
					const to = (by * columns + (columns - 1 - bx)) * BLOCK;
					for (let index = 0; index < BLOCK; index++) {
						const value = coefficients[from + index]!;
						grid.coefficients[to + index] = index % 2 === 1 ? -value : value;
					}
				}
			}

			return { ...plane, grid };
		}),
	};
}

function flipVertically(picture: Picture): Picture {
	const mcu = mcuSize(picture.planes).y;
	const kept = Math.floor(picture.height / mcu);
	if (kept < 1)
		throw new UnrotatableImage("The photo is shorter than one block.");

	return {
		width: picture.width,
		height: kept * mcu,
		planes: picture.planes.map((plane) => {
			const { blocksX, coefficients } = plane.grid;
			const rows = kept * plane.v;
			const grid = newGrid(blocksX, rows);
			for (let by = 0; by < rows; by++) {
				for (let bx = 0; bx < blocksX; bx++) {
					const from = (by * blocksX + bx) * BLOCK;
					const to = ((rows - 1 - by) * blocksX + bx) * BLOCK;
					for (let index = 0; index < BLOCK; index++) {
						const value = coefficients[from + index]!;
						grid.coefficients[to + index] =
							Math.floor(index / 8) % 2 === 1 ? -value : value;
					}
				}
			}

			return { ...plane, grid };
		}),
	};
}
