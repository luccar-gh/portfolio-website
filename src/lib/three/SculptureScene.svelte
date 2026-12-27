<script lang="ts">
	import { untrack } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import {
		BoxGeometry,
		BufferGeometry,
		Color,
		CylinderGeometry,
		DynamicDrawUsage,
		Float32BufferAttribute,
		InstancedMesh,
		LineBasicMaterial,
		LineSegments,
		MeshLambertMaterial,
		Object3D,
		OrthographicCamera
	} from 'three';
	import { DIMS, Mat, getCar, nowScale, smooth, thenScale, type View } from './car';
	import { objects } from '#lib/design/palettes.ts';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { onScreen } from '#lib/state/onscreen.svelte.ts';

	type Props = {
		mode: 'then' | 'now';
		t: number;
		/** camera angles in degrees: yaw around the up axis, pitch above the floor */
		yaw: number;
		pitch: number;
		instant: boolean;
		onview?: (v: View) => void;
	};
	let { mode, t, yaw, pitch, instant, onview }: Props = $props();

	const { invalidate, size, renderer, autoRenderTask } = useThrelte();
	const v = getCar();

	/* ---------- bricks and studs ---------- */

	const brick = new BoxGeometry(0.94, 0.94, 0.94);
	const stud = new CylinderGeometry(0.28, 0.28, 0.17, 10, 1);
	const material = new MeshLambertMaterial();
	const bricks = new InstancedMesh(brick, material, v.count);
	const studIdx = [...Array(v.count).keys()].filter((i) => !smooth(v.mat[i]));
	const studs = new InstancedMesh(stud, material, studIdx.length);
	for (const m of [bricks, studs]) {
		m.instanceMatrix.setUsage(DynamicDrawUsage);
		m.frustumCulled = false;
	}

	const dummy = new Object3D();
	const scale = new Float32Array(v.count);

	function layout() {
		const then = mode === 'then';
		for (let i = 0; i < v.count; i++) scale[i] = then ? thenScale(v, i, t) : nowScale(v, i, t);
		const lift = (s: number) => (then ? (1 - s) * 2.5 : 0);
		for (let i = 0; i < v.count; i++) {
			const s = scale[i];
			dummy.position.set(v.pos[i * 3], v.pos[i * 3 + 1] + lift(s), v.pos[i * 3 + 2]);
			dummy.scale.setScalar(s);
			dummy.updateMatrix();
			bricks.setMatrixAt(i, dummy.matrix);
		}
		// a stud shows while nothing sits on top of its brick
		studIdx.forEach((i, k) => {
			const up = v.above[i];
			const s = up >= 0 && scale[up] > 0.5 ? 0 : scale[i];
			dummy.position.set(v.pos[i * 3], v.pos[i * 3 + 1] + 0.555 + lift(s), v.pos[i * 3 + 2]);
			dummy.scale.setScalar(s);
			dummy.updateMatrix();
			studs.setMatrixAt(k, dummy.matrix);
		});
		bricks.instanceMatrix.needsUpdate = true;
		studs.instanceMatrix.needsUpdate = true;
		invalidate();
	}

	/* ---------- floor grid and axes, as in a modelling tool ---------- */

	const E = 32; // half size of the floor, in bricks
	const STEP = 2;
	const SEG = 4;
	function lines(list: [number, number, number, number][]) {
		const pos: number[] = [];
		const n = (2 * E) / SEG;
		for (const [x0, z0, x1, z1] of list)
			for (let s = 0; s < n; s++) {
				const a = s / n;
				const b = (s + 1) / n;
				pos.push(x0 + (x1 - x0) * a, 0, z0 + (z1 - z0) * a);
				pos.push(x0 + (x1 - x0) * b, 0, z0 + (z1 - z0) * b);
			}
		const g = new BufferGeometry();
		g.setAttribute('position', new Float32BufferAttribute(pos, 3));
		g.setAttribute('color', new Float32BufferAttribute(new Float32Array(pos.length), 3));
		return g;
	}
	const gridLines: [number, number, number, number][] = [];
	for (let k = -E; k <= E; k += STEP) if (k !== 0) gridLines.push([-E, k, E, k], [k, -E, k, E]);
	const gridGeo = lines(gridLines);
	const axesGeo = lines([
		[-E, 0, E, 0], // x
		[0, -E, 0, E] // z
	]);
	const lineMat = new LineBasicMaterial({ vertexColors: true });
	const grid = new LineSegments(gridGeo, lineMat);
	const axes = new LineSegments(axesGeo, lineMat);
	axes.position.y = 0.01;

	/** Fade to the page color toward the edge, so the floor has no hard border. */
	function tint(g: BufferGeometry, colorAt: (x: number, z: number) => Color, bg: Color) {
		const p = g.getAttribute('position');
		const c = g.getAttribute('color');
		const out = new Color();
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i);
			const z = p.getZ(i);
			const r = Math.min(1, Math.hypot(x, z) / E);
			const fade = r < 0.4 ? 1 : Math.max(0, 1 - (r - 0.4) / 0.6) ** 2;
			out.copy(bg).lerp(colorAt(x, z), fade);
			c.setXYZ(i, out.r, out.g, out.b);
		}
		c.needsUpdate = true;
	}

	/* ---------- color ---------- */

	// The car is a printed object: its colors stay put. The block keeps its three layers,
	// which draw the car's outline as it is cut, in the car's own colors and none other
	// (Carlos, 26 Dec 2026): the lamps' yellow outside, the rims' silver in the middle, and
	// next to the car the body's own white, so the long carving of the details is clean.
	const car: Record<number, Color> = {
		[Mat.body]: new Color(objects.paper),
		[Mat.glass]: new Color(objects.ink),
		[Mat.tire]: new Color(objects.wood),
		[Mat.rim]: new Color(objects.silver),
		[Mat.lamp]: new Color(objects.yellow),
		[Mat.tail]: new Color(objects.red),
		[Mat.trim]: new Color(objects.wood)
	};

	function paint() {
		const c = palette.current.colors;
		const bands = [car[Mat.body], car[Mat.body], car[Mat.rim], car[Mat.lamp]];
		const colorOf = (i: number) => (v.mat[i] === Mat.block ? bands[v.band[i]] : car[v.mat[i]]);
		for (let i = 0; i < v.count; i++) bricks.setColorAt(i, colorOf(i));
		studIdx.forEach((i, k) => studs.setColorAt(k, colorOf(i)));
		for (const m of [bricks, studs]) if (m.instanceColor) m.instanceColor.needsUpdate = true;

		const bg = new Color(c.bg);
		const minor = new Color(c.line).lerp(new Color(c.muted), 0.15);
		const major = new Color(c.line).lerp(new Color(c.muted), 0.6);
		// every fourth line is a major one, as in a modelling tool
		const isMajor = (x: number, z: number) =>
			(Math.abs(x) === E || Math.abs(x) % 8 === 0) && (Math.abs(z) === E || Math.abs(z) % 8 === 0);
		tint(gridGeo, (x, z) => (isMajor(x, z) ? major : minor), bg);
		const xAxis = new Color(c.red);
		const zAxis = new Color(c.blue);
		tint(axesGeo, (x) => (x === 0 ? zAxis : xAxis), bg);
		invalidate();
	}

	$effect(() => {
		void mode;
		void t;
		layout();
	});

	// recolor only where someone can see it; off screen it waits (see onscreen.svelte.ts)
	const view = onScreen(() => renderer.domElement);
	let painted = -1;
	$effect(() => {
		const version = palette.version;
		if (!view.seen || painted === version) return;
		painted = version;
		paint();
	});

	/* ---------- camera: orbit around the car ---------- */

	const camera = new OrthographicCamera();
	camera.near = 1;
	camera.far = 1000;
	const TARGET_Y = DIMS.h / 2;
	const CAR = { l: 20, h: DIMS.h / 2 - 1, w: 8 }; // half extents around the target
	const R = 100;
	const rad = Math.PI / 180;

	// start where the props start; after that, ease toward them
	let curYaw = untrack(() => yaw);
	let curPitch = untrack(() => pitch);
	let moving = $state(true);
	$effect(() => {
		void yaw;
		void pitch;
		moving = true;
	});

	function place() {
		const a = curYaw * rad;
		const e = curPitch * rad;
		camera.position.set(
			R * Math.cos(e) * Math.sin(a),
			TARGET_Y + R * Math.sin(e),
			R * Math.cos(e) * Math.cos(a)
		);
		camera.lookAt(0, TARGET_Y, 0);
	}
	place();

	useTask(
		(delta) => {
			const k = instant ? 1 : Math.min(1, delta * 12);
			curYaw += (yaw - curYaw) * k;
			curPitch += (pitch - curPitch) * k;
			if (Math.abs(yaw - curYaw) < 0.01 && Math.abs(pitch - curPitch) < 0.01) {
				curYaw = yaw;
				curPitch = pitch;
				moving = false;
			}
			place();
		},
		{ running: () => moving }
	);

	// Report what was drawn: the angles and the renderer's own draw-call count.
	useTask(() => onview?.({ yaw: curYaw, pitch: curPitch, calls: renderer.info.render.calls }), {
		after: autoRenderTask,
		autoInvalidate: false
	});

	/*
	 * Zoom: the car, seen from every angle the orbit allows, fits the canvas
	 * (the block around it fits from the default view). Fixed per canvas size,
	 * so orbiting never breathes in and out.
	 */
	const reach = (() => {
		let x = 0;
		let y = 0;
		const corners = [-1, 1].flatMap((sx) =>
			[-1, 1].flatMap((sy) => [-1, 1].map((sz) => [sx * CAR.l, sy * CAR.h, sz * CAR.w]))
		);
		for (let ya = 0; ya < 360; ya += 15)
			for (const pa of [5, 30, 55, 85]) {
				const a = ya * rad;
				const e = pa * rad;
				const right = [Math.cos(a), 0, -Math.sin(a)];
				const up = [-Math.sin(e) * Math.sin(a), Math.cos(e), -Math.sin(e) * Math.cos(a)];
				for (const c of corners) {
					x = Math.max(x, Math.abs(c[0] * right[0] + c[2] * right[2]));
					y = Math.max(y, Math.abs(c[0] * up[0] + c[1] * up[1] + c[2] * up[2]));
				}
			}
		return { x, y };
	})();
	const zoom = $derived(
		Math.min($size.width / (2 * reach.x * 1.04), $size.height / (2 * reach.y * 1.04))
	);
	$effect(() => {
		camera.zoom = zoom;
		camera.updateProjectionMatrix();
		invalidate();
	});

	$effect(() => {
		return () => {
			for (const d of [brick, stud, material, bricks, studs, gridGeo, axesGeo, lineMat])
				d.dispose();
		};
	});

	// let the browser have the WebGL context back now, not whenever it collects it
	$effect(() => () => renderer.forceContextLoss());
</script>

<T is={camera} makeDefault />
<T.AmbientLight intensity={0.6} />
<T.DirectionalLight position={[3.5, 10, 6.5]} intensity={3.0} />
<T.DirectionalLight position={[-6, 3, -4]} intensity={0.5} />
<T is={grid} />
<T is={axes} />
<T is={bricks} />
<T is={studs} />
