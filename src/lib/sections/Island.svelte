<!--
	A phone's way around the page (Carlos, 26 Dec 2026): five of the seven sections of
	the top bar (content/nav.ts says which), as pixel pictures in one small box at the
	bottom, where a thumb reaches. The section on screen is filled in ink, and it stays
	filled across a section that is not on the bar. Phones only; wider screens have the
	words on top.
-->
<script lang="ts">
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { sectionIcons } from '#lib/pixel/sprites.ts';
	import { sections } from '#lib/content/nav.ts';
	import { phone } from '#lib/state/phone.svelte.ts';

	const stops = sections.filter((s) => s.island);
	let current = $state<string>(stops[0].id);
	$effect(() => phone.watch());

	/*
	 * the stop for what is under the middle of the screen. Every part of the page is
	 * watched, and one with no picture of its own (Human, the motto, Anatomy) counts as
	 * the stop before it, so a jump straight into one still lights the right picture.
	 * The last stop once the page is at its end.
	 */
	$effect(() => {
		if (!phone.on) return;
		const owner = new Map<Element, string>();
		const io = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) current = owner.get(e.target) ?? current;
			},
			{ rootMargin: '-50% 0px -50% 0px' }
		);
		let last: string = stops[0].id;
		for (const el of document.querySelectorAll('main [data-section][id]')) {
			if (stops.some((s) => s.id === el.id)) last = el.id;
			owner.set(el, last);
			io.observe(el);
		}
		const end = () => {
			if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4)
				current = stops[stops.length - 1].id;
		};
		addEventListener('scroll', end, { passive: true });
		return () => {
			io.disconnect();
			removeEventListener('scroll', end);
		};
	});

	// the top scrolls there itself, as in the top bar: a second tap on #top moved nothing
	function go(e: MouseEvent, id: string) {
		if (id !== 'top') return;
		e.preventDefault();
		scrollTo({ top: 0 });
	}
</script>

<nav class="island" aria-label="Sections" data-x="Island">
	{#each stops as s (s.id)}
		<a
			href="#{s.id}"
			aria-label={s.label}
			title={s.label}
			aria-current={current === s.id ? 'location' : undefined}
			onclick={(e) => go(e, s.id)}
		>
			<Pixels map={sectionIcons[s.id]} colors={{ k: 'currentColor' }} size={2} />
		</a>
	{/each}
</nav>

<style>
	.island {
		display: none;
	}
	@media (max-width: 43.98rem) {
		.island {
			position: fixed;
			z-index: 50;
			left: 50%;
			bottom: calc(var(--spacing) * 2 + env(safe-area-inset-bottom, 0px));
			translate: -50% 0;
			display: flex;
			/* a unit between the pictures, so each one reads on its own (Carlos, 26 Dec 2026) */
			gap: calc(var(--spacing) * 2);
			padding: 4px;
			background: var(--c-bg);
			border: 1px solid var(--c-ink);
			box-shadow: 4px 4px 0 var(--c-ink);
		}
		a {
			display: grid;
			place-items: center;
			width: 48px;
			height: 40px;
			color: var(--c-ink);
		}
		a[aria-current] {
			background: var(--c-ink);
			color: var(--c-bg);
		}
		a:focus-visible {
			outline: 2px solid var(--c-redline);
			outline-offset: -2px;
		}
		/* out of the way of the keyboard while a field is being typed in */
		:global(body:has(:is(input, textarea):focus)) .island {
			display: none;
		}
	}
	@media (max-width: 22.49rem) {
		a {
			width: 44px;
		}
	}
</style>
