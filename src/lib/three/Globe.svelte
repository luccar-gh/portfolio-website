<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { NoToneMapping } from 'three';
	import GlobeScene from './GlobeScene.svelte';
	import Steady from './Steady.svelte';
	import type { Place } from '#lib/content/offscreen.ts';

	/** `active` = on screen. Off screen, the globe stops rendering. */
	type Props = {
		places: Pick<Place, 'id' | 'kind' | 'visits'>[];
		focus: string | null;
		active: boolean;
	};
	let { places, focus, active }: Props = $props();
</script>

<!-- the slot is square: held at its size while the chat glides, then resized once -->
<Steady>
	<Canvas toneMapping={NoToneMapping} dpr={[1, 2]} renderMode={active ? 'always' : 'manual'}>
		<GlobeScene {places} {focus} />
	</Canvas>
</Steady>
