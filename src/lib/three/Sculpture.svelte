<!-- Lazy-loaded entry: everything Three.js-related for the Method section. -->
<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { NoToneMapping } from 'three';
	import SculptureScene from './SculptureScene.svelte';
	import type { View } from './car';

	type Props = {
		mode: 'then' | 'now';
		t: number;
		yaw: number;
		pitch: number;
		instant: boolean;
		onview?: (v: View) => void;
	};
	let props: Props = $props();
</script>

<Canvas renderMode="on-demand" toneMapping={NoToneMapping} dpr={[1, 2]}>
	<SculptureScene {...props} />
</Canvas>
