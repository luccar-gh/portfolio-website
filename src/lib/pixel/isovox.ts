/**
 * Tiny pixel-isometric voxel renderer for 2D canvas. Each voxel is drawn as a
 * hand-shaped 8 × 8 pixel sprite (2:1 isometric), back to front, so the
 * result is real pixel art, not a smoothed 3D render.
 */

export type Voxel = { x: number; y: number; z: number; c: string };

export const SPRITE = { w: 8, top: 4, h: 8, stepX: 4, stepZ: 2, stepY: 4 } as const;

function shade(hex: string, k: number): string {
	const n = parseInt(hex.replace('#', ''), 16);
	const r = Math.round(((n >> 16) & 255) * k);
	const g = Math.round(((n >> 8) & 255) * k);
	const b = Math.round((n & 255) * k);
	return `rgb(${r},${g},${b})`;
}

export function bounds(voxels: Voxel[]) {
	let minX = Infinity,
		maxX = -Infinity,
		minY = Infinity,
		maxY = -Infinity;
	for (const v of voxels) {
		const sx = (v.x - v.z) * SPRITE.stepX;
		const sy = (v.x + v.z) * SPRITE.stepZ - v.y * SPRITE.stepY;
		minX = Math.min(minX, sx);
		maxX = Math.max(maxX, sx + SPRITE.w);
		minY = Math.min(minY, sy);
		maxY = Math.max(maxY, sy + SPRITE.h);
	}
	return { minX, minY, width: maxX - minX, height: maxY - minY };
}

export function draw(ctx: CanvasRenderingContext2D, voxels: Voxel[], ox = 0, oy = 0) {
	// painter's order: far (small x+z) first, low y first
	const sorted = [...voxels].sort((a, b) => a.x + a.z - (b.x + b.z) || a.y - b.y || a.x - b.x);
	for (const v of sorted) {
		const sx = ox + (v.x - v.z) * SPRITE.stepX;
		const sy = oy + (v.x + v.z) * SPRITE.stepZ - v.y * SPRITE.stepY;
		const top = v.c;
		const left = shade(v.c, 0.82);
		const right = shade(v.c, 0.64);
		// left face
		ctx.fillStyle = left;
		ctx.fillRect(sx, sy + 2, 4, 5);
		ctx.fillRect(sx + 2, sy + 7, 2, 1);
		// right face
		ctx.fillStyle = right;
		ctx.fillRect(sx + 4, sy + 2, 4, 5);
		ctx.fillRect(sx + 4, sy + 7, 2, 1);
		// top face (diamond)
		ctx.fillStyle = top;
		ctx.fillRect(sx + 2, sy, 4, 1);
		ctx.fillRect(sx, sy + 1, 8, 2);
		ctx.fillRect(sx + 2, sy + 3, 4, 1);
	}
}

/* ---------- Josef Hartwig's Bauhaus chess set (1924), in voxels ---------- */

type Build = (put: (x: number, y: number, z: number) => void) => void;

const box =
	(x0: number, y0: number, z0: number, w: number, h: number, d: number): Build =>
	(put) => {
		for (let y = y0; y < y0 + h; y++)
			for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) put(x, y, z);
	};

export const hartwig: Record<string, Build[]> = {
	// the king: a cube crowned by a smaller cube turned 45°
	king: [
		box(0, 0, 0, 4, 4, 4),
		(put) => {
			for (const [x, z] of [
				[1, 0],
				[2, 0],
				[0, 1],
				[1, 1],
				[2, 1],
				[3, 1],
				[0, 2],
				[1, 2],
				[2, 2],
				[3, 2],
				[1, 3],
				[2, 3]
			])
				for (let y = 4; y < 6; y++) put(x, y, z);
		}
	],
	// the queen: a cube carrying a ball
	queen: [
		box(0, 0, 0, 4, 4, 4),
		(put) => {
			for (let y = 4; y < 7; y++)
				for (let z = 0; z < 4; z++)
					for (let x = 0; x < 4; x++) {
						const d = Math.hypot(x - 1.5, y - 5.2, z - 1.5);
						if (d <= 1.75) put(x, y, z);
					}
		}
	],
	// the bishop: an X, because it moves on diagonals
	bishop: [
		box(0, 0, 0, 4, 2, 4),
		(put) => {
			for (let y = 2; y < 6; y++)
				for (let i = 0; i < 4; i++) {
					put(i, y, i);
					put(3 - i, y, i);
				}
		}
	],
	// the knight: an L, like its jump
	knight: [box(0, 0, 0, 4, 3, 4), box(0, 3, 0, 4, 3, 2)],
	// the rook: a cube, because it moves straight
	rook: [box(0, 0, 0, 4, 4, 4)],
	// the pawn: a small cube
	pawn: [box(1, 0, 1, 2, 2, 2)]
};

export function piece(name: keyof typeof hartwig, c: string, ox = 0, oz = 0, oy = 0): Voxel[] {
	const out = new Map<string, Voxel>();
	for (const b of hartwig[name])
		b((x, y, z) => out.set(`${x},${y},${z}`, { x: x + ox, y: y + oy, z: z + oz, c }));
	return [...out.values()];
}
