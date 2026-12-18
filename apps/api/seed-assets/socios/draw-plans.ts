import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import {
	PLAN_HEIGHT,
	PLAN_WIDTH,
	type PlanLayout,
	type RoomRect,
	layouts,
} from "../../src/db/seed/socios/socios-layouts";
import {
	type PlanFile,
	type PlanFileDiscipline,
	planFiles,
} from "../../src/db/seed/socios/socios-plan-files";

const OUT = join(import.meta.dirname, "plans");
const WET_ROOMS = new Set([
	"Cozinha",
	"Banheiro",
	"Banheiro social",
	"Área de serviço",
	"Lavabo",
	"Suíte",
]);
const DISCIPLINE_TITLE: Record<PlanFileDiscipline, string> = {
	geral: "Planta geral",
	hidraulica: "Planta hidráulica",
	eletrica: "Planta elétrica",
	impermeabilizacao: "Planta de impermeabilização",
};

const px = (rect: RoomRect) => ({
	x: rect.x * PLAN_WIDTH,
	y: rect.y * PLAN_HEIGHT,
	w: rect.w * PLAN_WIDTH,
	h: rect.h * PLAN_HEIGHT,
});

function overlay(
	discipline: PlanFileDiscipline,
	name: string,
	rect: RoomRect,
): string {
	const { x, y, w, h } = px(rect);
	const cx = x + w / 2;
	const cy = y + h / 2;
	if (discipline === "hidraulica" && WET_ROOMS.has(name)) {
		return `<line x1="${x}" y1="${y + h - 14}" x2="${cx}" y2="${y + h - 14}" stroke="#2563eb" stroke-width="6"/><circle cx="${cx}" cy="${y + h - 14}" r="14" fill="#2563eb"/><circle cx="${x + 30}" cy="${y + h - 14}" r="9" fill="#fff" stroke="#2563eb" stroke-width="4"/>`;
	}
	if (discipline === "eletrica") {
		return `<rect x="${x + 22}" y="${y + h - 46}" width="26" height="26" fill="#fff" stroke="#d97706" stroke-width="5"/><circle cx="${cx}" cy="${y + 40}" r="13" fill="#d97706"/><rect x="${x + w - 52}" y="${y + h - 46}" width="26" height="26" fill="#fff" stroke="#d97706" stroke-width="5"/>`;
	}
	if (discipline === "impermeabilizacao" && name !== "Casa de máquinas") {
		return `<rect x="${x + 16}" y="${y + 16}" width="${w - 32}" height="${h - 32}" fill="url(#hatch)" stroke="#0e7490" stroke-width="4" stroke-dasharray="14 8"/>`;
	}
	return "";
}

function svgOf(layout: PlanLayout, discipline: PlanFileDiscipline): string {
	const rooms = Object.entries(layout.rooms)
		.map(([name, rect]) => {
			const { x, y, w, h } = px(rect);
			const fontSize = Math.min(34, (w - 24) / (name.length * 0.52));
			return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f6f4ef" stroke="#2b2b2b" stroke-width="10"/>${overlay(discipline, name, rect)}<text x="${x + w / 2}" y="${y + 52}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${fontSize.toFixed(1)}" fill="#2b2b2b">${name}</text>`;
		})
		.join("");
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${PLAN_WIDTH}" height="${PLAN_HEIGHT}" viewBox="0 0 ${PLAN_WIDTH} ${PLAN_HEIGHT}"><defs><pattern id="hatch" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="22" stroke="#67e8f9" stroke-width="8"/></pattern></defs><rect width="${PLAN_WIDTH}" height="${PLAN_HEIGHT}" fill="#ffffff"/>${rooms}<text x="40" y="${PLAN_HEIGHT - 28}" font-family="Helvetica, Arial, sans-serif" font-size="30" fill="#6b6b6b">${layout.title} · ${DISCIPLINE_TITLE[discipline]}</text></svg>`;
}

function chromeBinary(): string {
	if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
	const cache = join(homedir(), "Library/Caches/ms-playwright");
	const shell = readdirSync(cache).find((dir) =>
		dir.startsWith("chromium_headless_shell"),
	);
	if (!shell) {
		throw new Error(
			"No headless Chromium found: set CHROME_BIN or run `bunx playwright install chromium`.",
		);
	}
	const base = join(cache, shell);
	const build = readdirSync(base).find((dir) =>
		dir.startsWith("chrome-headless-shell"),
	)!;
	return join(base, build, "chrome-headless-shell");
}

function drawAll(): void {
	const chrome = chromeBinary();
	const scratch = mkdtempSync(join(tmpdir(), "socios-plans-"));
	mkdirSync(OUT, { recursive: true });
	for (const file of planFiles) draw(chrome, scratch, file);
}

function draw(chrome: string, scratch: string, file: PlanFile): void {
	const svg = join(scratch, `${file.fileName}.svg`);
	writeFileSync(svg, svgOf(layouts[file.layout], file.discipline));
	const result = spawnSync(chrome, [
		"--headless",
		"--no-sandbox",
		"--hide-scrollbars",
		`--screenshot=${join(OUT, file.fileName)}`,
		`--window-size=${PLAN_WIDTH},${PLAN_HEIGHT}`,
		`file://${svg}`,
	]);
	if (result.status !== 0) {
		throw new Error(`Drawing ${file.fileName} failed: ${result.stderr}`);
	}
	console.log(`drew ${file.fileName}`);
}

drawAll();
