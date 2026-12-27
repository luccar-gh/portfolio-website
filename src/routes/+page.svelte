<script lang="ts">
	import type { PageProps } from './$types';
	import Nav from '#lib/sections/Nav.svelte';
	import Hero from '#lib/sections/Hero.svelte';
	import Method from '#lib/sections/Method.svelte';
	import Motto from '#lib/sections/Motto.svelte';
	import Human from '#lib/sections/Human.svelte';
	import Work from '#lib/sections/Work.svelte';
	import Offscreen from '#lib/sections/Offscreen.svelte';
	import Anatomy from '#lib/sections/Anatomy.svelte';
	import Talk from '#lib/sections/Talk.svelte';
	import Colophon from '#lib/sections/Colophon.svelte';
	import Island from '#lib/sections/Island.svelte';
	import { SITE_URL, profile } from '#lib/content/profile.ts';

	let { data }: PageProps = $props();
	const title = `${profile.name}, ${profile.role.toLowerCase()}`;
	const description = profile.about[0];
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={SITE_URL} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={SITE_URL} />
	<meta property="og:type" content="website" />
</svelte:head>

<a class="skip pixel" href="#top">Skip to content</a>
<Nav />
<main>
	<Hero />
	<Method />
	<Motto />
	<Human />
	<Work portfolio={data.documents.find((d) => d.label === 'Portfolio')} />
	<Offscreen />
	<Anatomy stack={data.stack} build={data.build} code={data.code} />
	<Talk documents={data.documents} />
</main>
<Colophon />
<Island />

<style>
	.skip {
		position: absolute;
		left: 8px;
		top: -40px;
		z-index: 100;
		padding: 8px 12px;
		background: var(--c-ink);
		color: var(--c-bg);
	}
	.skip:focus {
		top: 8px;
	}
</style>
