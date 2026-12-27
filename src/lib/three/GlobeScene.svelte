<script lang="ts">
	import { untrack } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import {
		BoxGeometry,
		Color,
		Group,
		IcosahedronGeometry,
		InstancedMesh,
		Mesh,
		MeshLambertMaterial,
		Object3D,
		Vector3
	} from 'three';
	import globe from '#lib/data/globe.json';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { objects } from '#lib/design/palettes.ts';
	import { onScreen } from '#lib/state/onscreen.svelte.ts';
	import type { Place } from '#lib/content/offscreen.ts';

	type Props = { places: Pick<Place, 'id' | 'kind'>[]; focus: string | null };
	let { places, focus }: Props = $props();

	const { invalidate, size, dom, renderer } = useThrelte();

	const R = 10;
	const deg = Math.PI / 180;
	const toVec = (lat: number, lon: number, r: number) =>
		new Vector3(
			Math.cos(lat * deg) * Math.sin(lon * deg),
			Math.sin(lat * deg),
			Math.cos(lat * deg) * Math.cos(lon * deg)
		).multiplyScalar(r);

	const count = globe.points.length / 3;
	const byId = new Map(globe.countries.map((c, i) => [c.id, i]));

	/** Voxel size from the sampling density, so a denser globe gets finer voxels. */
	const cell = R * Math.sqrt((4 * Math.PI) / globe.sphere) * 0.92;

	/** All land sits at one height: places are told apart by color only. */

	// land voxels, oriented along the surface normal
	const boxGeo = new BoxGeometry(cell, cell, cell);
	const landMat = new MeshLambertMaterial();
	const land = new InstancedMesh(boxGeo, landMat, count);
	const sea = new Mesh(
		new IcosahedronGeometry(R - cell * 0.4, 3),
		new MeshLambertMaterial({ flatShading: true })
	);

	// markers: places too small for the land grid (Monaco, Gibraltar…) get one voxel
	const markMat = new MeshLambertMaterial();
	const marks = new InstancedMesh(boxGeo, markMat, 64);
	let markIds: number[] = [];

	// one pin: where I am based
	const PIN = 4;
	const pinGeo = new BoxGeometry(cell * 1.6, cell * 1.6, cell * 1.6);
	const pinMat = new MeshLambertMaterial();
	const pins = new InstancedMesh(pinGeo, pinMat, PIN);

	const world = new Group();
	world.add(sea, land, marks, pins);

	const dummy = new Object3D();
	const up = new Vector3(0, 1, 0);

	const hot = $derived(
		new Set(
			places.flatMap((p) => {
				const i = byId.get(p.id);
				return i === undefined ? [] : [i];
			})
		)
	);

	function put(
		mesh: InstancedMesh,
		k: number,
		lat: number,
		lon: number,
		lift: number,
		h = 1,
		s = 1
	) {
		const n = toVec(lat, lon, 1);
		dummy.position.copy(n).multiplyScalar(R + lift);
		dummy.quaternion.setFromUnitVectors(up, n);
		dummy.scale.set(s, h * s, s);
		dummy.updateMatrix();
		mesh.setMatrixAt(k, dummy.matrix);
	}

	function build() {
		for (let i = 0; i < count; i++)
			put(land, i, globe.points[i * 3], globe.points[i * 3 + 1], cell / 2);
		land.instanceMatrix.needsUpdate = true;

		markIds = [];
		for (const i of hot) {
			const c = globe.countries[i];
			if (c.n > 0 || markIds.length >= 64) continue;
			put(marks, markIds.length, c.c[0], c.c[1], cell / 2);
			markIds.push(i);
		}
		marks.count = markIds.length;
		marks.instanceMatrix.needsUpdate = true;

		const based = places.find((p) => p.kind === 'based');
		const b = based ? byId.get(based.id) : undefined;
		pins.count = b === undefined ? 0 : PIN;
		if (b !== undefined) {
			const [lat, lon] = globe.countries[b].c;
			for (let j = 0; j < PIN; j++)
				put(pins, j, lat, lon, cell * (1.6 + j * 1.25), 1, j === PIN - 1 ? 1.3 : 0.75);
		}
		pins.instanceMatrix.needsUpdate = true;
	}

	function paint() {
		const c = palette.current.colors;
		const landC = new Color(c.land);
		const hotC = new Color(c.visited);
		const pickC = new Color(c.picked);
		const f = focus ? byId.get(focus) : undefined;
		for (let i = 0; i < count; i++) {
			const idx = globe.points[i * 3 + 2];
			land.setColorAt(i, idx === f ? pickC : hot.has(idx) ? hotC : landC);
		}
		if (land.instanceColor) land.instanceColor.needsUpdate = true;
		for (let k = 0; k < markIds.length; k++) marks.setColorAt(k, markIds[k] === f ? pickC : hotC);
		if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
		// the pin is an object: a steel stem under the picked head, in every palette
		const stem = new Color(objects['silver-dark']);
		for (let k = 0; k < pins.count; k++) pins.setColorAt(k, k === PIN - 1 ? pickC : stem);
		if (pins.instanceColor) pins.instanceColor.needsUpdate = true;
		(sea.material as MeshLambertMaterial).color.set(c.sea);
		invalidate();
	}

	// the shape is built once; its first coat is painted here without tracking the
	// palette, so later palette clicks go only through the on-screen check below
	$effect(() => {
		build();
		untrack(paint);
	});
	// recolor only where someone can see it; off screen it waits (see onscreen.svelte.ts)
	const view = onScreen(() => renderer.domElement);
	let painted = '';
	$effect(() => {
		const key = `${palette.version}·${focus}`;
		if (!view.seen || painted === key) return;
		painted = key;
		paint();
	});

	// rotation: idle spin, drag, or ease to a focused country
	let yaw = -10 * deg;
	let pitch = 18 * deg;
	let target: { yaw: number; pitch: number } | null = null;
	let dragging = false;
	const reduce =
		typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

	$effect(() => {
		if (!focus) return;
		const i = byId.get(focus);
		if (i === undefined) return;
		const c = globe.countries[i];
		// shortest way around
		let ty = -c.c[1] * deg;
		while (ty - yaw > Math.PI) ty -= 2 * Math.PI;
		while (ty - yaw < -Math.PI) ty += 2 * Math.PI;
		target = { yaw: ty, pitch: c.c[0] * deg };
	});

	useTask((delta) => {
		if (target) {
			const k = Math.min(1, delta * 4);
			yaw += (target.yaw - yaw) * k;
			pitch += (target.pitch - pitch) * k;
			if (Math.abs(target.yaw - yaw) < 0.001 && Math.abs(target.pitch - pitch) < 0.001)
				target = null;
		} else if (!dragging && !reduce && !focus) {
			yaw += delta * 0.12;
		}
		world.rotation.set(pitch, yaw, 0, 'XYZ');
	});

	$effect(() => {
		let last: { x: number; y: number } | null = null;
		const down = (e: PointerEvent) => {
			dragging = true;
			target = null;
			last = { x: e.clientX, y: e.clientY };
			dom.setPointerCapture?.(e.pointerId);
		};
		const move = (e: PointerEvent) => {
			if (!dragging || !last) return;
			yaw += (e.clientX - last.x) * 0.008;
			pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - last.y) * 0.008));
			last = { x: e.clientX, y: e.clientY };
		};
		const upFn = () => {
			dragging = false;
			last = null;
		};
		dom.addEventListener('pointerdown', down);
		// a vertical swipe on touch cancels the pointer (touch-action: pan-y): that ends
		// the drag too, or the globe would follow the next touch anywhere on the page
		dom.addEventListener('lostpointercapture', upFn);
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', upFn);
		window.addEventListener('pointercancel', upFn);
		return () => {
			dom.removeEventListener('pointerdown', down);
			dom.removeEventListener('lostpointercapture', upFn);
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', upFn);
			window.removeEventListener('pointercancel', upFn);
		};
	});

	// everything built by hand is freed by hand: Threlte only disposes what it made
	$effect(() => () => {
		land.dispose();
		marks.dispose();
		pins.dispose();
		boxGeo.dispose();
		pinGeo.dispose();
		landMat.dispose();
		markMat.dispose();
		pinMat.dispose();
		sea.geometry.dispose();
		(sea.material as MeshLambertMaterial).dispose();
	});

	const zoom = $derived(Math.min($size.width, $size.height) / (2 * R * 1.22));

	// let the browser have the WebGL context back now, not whenever it collects it
	$effect(() => () => renderer.forceContextLoss());
</script>

<T.OrthographicCamera makeDefault position={[0, 0, 60]} near={1} far={200} {zoom} />
<T.AmbientLight intensity={1.2} />
<T.DirectionalLight position={[-6, 8, 10]} intensity={2.4} />
<T is={world} />
