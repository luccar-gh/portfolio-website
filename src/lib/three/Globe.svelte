<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { NoToneMapping } from 'three';
	import GlobeScene from './GlobeScene.svelte';
	import type { Place } from '#lib/content/offscreen.ts';

	/** `active` = on screen. Off screen, the globe stops rendering. */
	type Props = {
		places: Pick<Place, 'id' | 'kind' | 'visits'>[];
		focus: string | null;
		active: boolean;
	};
	let { places, focus, active }: Props = $props();
</script>

<Canvas toneMapping={NoToneMapping} dpr={[1, 2]} renderMode={active ? 'always' : 'manual'}>
	<GlobeScene {places} {focus} />
</Canvas>
