<!-- "Paste this into your agent." Backed by real prerendered files. -->
<script lang="ts">
	import Spec from '#lib/clear/Spec.svelte';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { copySheets, tick } from '#lib/pixel/sprites.ts';
	import { AGENT_URLS, agentPrompt, skillInstall, SKILL_NAME } from '#lib/content/agents.ts';
	import { preview } from '#lib/state/preview.svelte.ts';
	import { PEEK_VIEWS, SQUARE_BELOW, type PeekShape } from '#lib/design/peek.ts';

	const tabs = [
		{
			id: 'prompt',
			label: 'Prompt',
			what: 'the prompt',
			hint: 'Paste into Claude, ChatGPT or any agent that can read a URL.',
			code: agentPrompt
		},
		{
			id: 'claude',
			label: 'Claude Code / Codex',
			what: 'the commands',
			hint: `Installs the "${SKILL_NAME}" skill in Claude Code and Codex.`,
			code: skillInstall
		},
		{
			id: 'files',
			label: 'Files',
			what: 'the links',
			hint: 'Generated at build time from the same content as this page.',
			code: `${AGENT_URLS.llms}\n${AGENT_URLS.skill}\n${AGENT_URLS.json}`
		}
	] as const;

	let active = $state(0);
	let copied = $state(false);
	let pre = $state<HTMLElement>();
	const tabEls: HTMLButtonElement[] = [];

	async function copy() {
		try {
			await navigator.clipboard.writeText(tabs[active].code);
			copied = true;
			setTimeout(() => (copied = false), 1400);
		} catch {
			// Clipboard blocked: select the text so the visitor can copy it by hand.
			const range = document.createRange();
			if (pre) range.selectNodeContents(pre);
			getSelection()?.removeAllRanges();
			getSelection()?.addRange(range);
		}
	}

	/*
	 * The site behind the hero button under the pointer (state/preview.svelte.ts), in a
	 * tab that opens for it and closes when the pointer leaves: three pixels of loading,
	 * then the live page over everything under the tabs, the hints and spec included, to
	 * show as much of it as the box holds. The page loads out of sight beforehand (warm)
	 * and shows once it is past its intro (SETTLE); until then its still stands in, taken
	 * at the same size (pnpm gen:peeks), and gives way to it. Only to look at: no pointer,
	 * no focus, nothing read aloud, and the tabs and panel underneath keep what they say.
	 */
	let box = $state({ w: 0, h: 0 });
	function measure(el: HTMLElement) {
		const ro = new ResizeObserver(([e]) => {
			box = { w: e.contentRect.width, h: e.contentRect.height };
		});
		ro.observe(el);
		return () => ro.disconnect();
	}
	// the shape closer to the box's; both cover it, cut from the top left
	const shape = $derived<PeekShape>(box.h && box.w / box.h < SQUARE_BELOW ? 'square' : 'wide');
	const view = $derived(PEEK_VIEWS[shape]);
	const fit = $derived(box.w ? Math.max(box.w / view.w, box.h / view.h) : 0);
	const still = $derived(preview.site ? preview.site.stills[shape] : '');

	// a short beat of loading every time, even when the site is already here: three
	// pixels light up one after another, then the site (Carlos, 27 Dec 2026)
	const BEAT = 420;
	let beat = $state(false);
	$effect(() => {
		if (!preview.site?.href) return;
		beat = true;
		const t = setTimeout(() => (beat = false), BEAT);
		return () => clearTimeout(t);
	});

	// from its load, long enough for both intros, Safari's included
	const SETTLE = 4500;
	let settled = $state<Record<string, boolean>>({});
	function onlive(href: string) {
		setTimeout(() => (settled[href] = true), SETTLE);
	}
	const live = $derived(!beat && !!preview.site && !!settled[preview.site.href]);

	let shown = $state<string | null>(null);
	let failed = $state<string | null>(null);
	const loaded = $derived(!beat && (live || (!!still && shown === still)));
	const host = $derived(preview.site ? new URL(preview.site.href).host.replace(/^www\./, '') : '');

	function onkey(e: KeyboardEvent) {
		if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
		e.preventDefault();
		active = (active + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
		tabEls[active]?.focus();
	}
</script>

<div class={['agent', { peeking: preview.site }]} data-x="AgentBlock">
	<div class="head">
		<span class="pixel">For your agent</span>
	</div>

	<div
		class="tabs"
		role="tablist"
		aria-label="Ways to read this portfolio with an agent"
		tabindex="-1"
		onkeydown={onkey}
	>
		{#each tabs as t, i (t.id)}
			<button
				bind:this={tabEls[i]}
				role="tab"
				id="tab-{t.id}"
				aria-selected={active === i}
				aria-controls="panel-agent"
				tabindex={active === i ? 0 : -1}
				class="tab pixel"
				onclick={() => (active = i)}
			>
				{t.label}
			</button>
		{/each}
		{#if preview.site}
			<span class="tab pixel peek-tab" aria-hidden="true">{preview.site.name}</span>
		{/if}
	</div>

	<!-- under the tabs: the panel and its foot, both covered while a site is open -->
	<div class="body" {@attach measure}>
		<div id="panel-agent" role="tabpanel" aria-labelledby="tab-{tabs[active].id}" class="panel">
			{#if tabs[active].id === 'files'}
				<pre bind:this={pre}><code
						>{#each [AGENT_URLS.llms, AGENT_URLS.skill, AGENT_URLS.json] as u (u)}<a
								href={u.replace(/^https?:\/\/[^/]+/, '')}
								class="link">{u.replace(/^https?:\/\//, '')}</a
							>
						{/each}</code
					></pre>
			{:else}
				<pre bind:this={pre}><code>{tabs[active].code}</code></pre>
			{/if}
			<!-- under the text, the width of the box: the one thing to do here -->
			<button class="copy" onclick={copy} aria-live="polite">
				<span>{copied ? 'Copied' : `Copy ${tabs[active].what}`}</span>
				<Pixels map={copied ? tick : copySheets} colors={{ k: 'currentColor' }} size={2} />
			</button>
		</div>

		<div class="foot">
			<!-- all three in one cell, only the active one seen: the box keeps its height on every tab -->
			<div class="hints">
				{#each tabs as t, i (t.id)}
					<p class={['pixel muted hint', { on: i === active }]} aria-hidden={i !== active}>
						{t.hint}
					</p>
				{/each}
			</div>
			<Spec target={pre} kind="padding" prefix="pre · " />
		</div>
		{#if preview.site}
			<div class="peek" aria-hidden="true">
				{#if failed !== still}
					<img
						src={still}
						alt=""
						decoding="async"
						class={{ on: loaded }}
						onload={(e) => (shown = e.currentTarget.getAttribute('src'))}
						onerror={(e) => (failed = e.currentTarget.getAttribute('src'))}
					/>
				{/if}
				{#if !loaded}
					<p class="pixel loading">
						{#if failed === still}{host}{:else}<span class="dots"></span>{/if}
					</p>
				{/if}
			</div>
		{/if}
		<!-- the live pages, loaded out of sight; the one asked for shows once past its intro -->
		{#if preview.warm.length}
			<div class="lives" aria-hidden="true">
				{#each preview.warm as href (href)}
					<iframe
						src={href}
						title=""
						tabindex="-1"
						sandbox="allow-scripts allow-same-origin"
						referrerpolicy="no-referrer"
						allow="autoplay 'none'; camera 'none'; microphone 'none'; geolocation 'none'; bluetooth 'none'; serial 'none'; usb 'none'"
						class={{ on: live && preview.site?.href === href }}
						style:width="{view.w}px"
						style:height="{view.h}px"
						style:scale={fit}
						onload={() => onlive(href)}
					></iframe>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	/* it may be stretched taller than its text (Hero): the code area takes the room */
	.agent {
		display: flex;
		flex-direction: column;
		flex: 1;
		border: 1px solid var(--c-ink);
		background: var(--c-surface);
	}
	.head {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding: 8px 16px;
		border-bottom: 1px solid var(--c-ink);
	}
	.muted {
		color: var(--c-muted);
	}
	/* the box sets the row's width, never the tabs: they shrink into it (contain) */
	.tabs {
		display: flex;
		border-bottom: 1px solid var(--c-ink);
		contain: inline-size;
	}
	/* a site opened beside them: they give it room as browser tabs do, by shrinking */
	.tab {
		flex: 0 1 auto;
		min-width: 0;
		padding: 8px 16px;
		border-right: 1px solid var(--c-ink);
		color: var(--c-ink);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.tab[aria-selected='true'] {
		background: var(--c-ink);
		color: var(--c-bg);
	}
	@media (hover: hover) {
		.tab:not([aria-selected='true']):hover {
			background: color-mix(in srgb, var(--c-ink) 8%, transparent);
		}
	}
	@media (hover: none) {
		.tab:not([aria-selected='true']):active {
			background: color-mix(in srgb, var(--c-ink) 8%, transparent);
		}
	}
	/* the open site is the tab on top; the chosen one only looks set aside */
	.peeking .tab[aria-selected='true'] {
		background: none;
		color: var(--c-ink);
	}
	/* only the name, the same width from the first frame: the loading is in the panel */
	.peek-tab {
		flex: none;
		background: var(--c-ink);
		color: var(--c-bg);
	}
	/* three pixels that light up in turn in the panel while the site loads, one beat (BEAT) a round */
	.dots {
		--d: 4px;
		flex: none;
		display: inline-block;
		width: calc(var(--d) * 5);
		height: var(--d);
		background: repeating-linear-gradient(
			to right,
			currentColor 0 var(--d),
			transparent var(--d) calc(var(--d) * 2)
		);
	}
	.loading .dots {
		--d: 8px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.dots {
			animation: dots 420ms steps(3, jump-none) infinite;
		}
		.peek-tab {
			animation: open 120ms steps(2);
		}
		.peek img {
			transition: opacity 160ms steps(2);
		}
		.lives iframe.on {
			animation: appear 160ms steps(2);
		}
	}
	@keyframes dots {
		from {
			clip-path: inset(0 80% 0 0);
		}
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	@keyframes appear {
		from {
			opacity: 0;
		}
	}
	@keyframes open {
		from {
			clip-path: inset(0 100% 0 0);
		}
	}
	.body {
		position: relative;
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	/* over the panel and its foot, the size of both; the still is cut to it from the top */
	.peek {
		position: absolute;
		z-index: 2;
		inset: 0;
		overflow: hidden;
		background: var(--c-bg);
		pointer-events: none;
	}
	.peek img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: top left;
		opacity: 0;
	}
	.peek img.on {
		opacity: 1;
	}
	/*
	 * Waiting behind the panel and its foot, whole and opaque, then in front of the still
	 * once asked for. Not hidden nor transparent: a browser rests a page it takes for
	 * unseen, and Silvia's brain would gather only once it showed. Covered, it runs on
	 * as if seen; off screen, the browser rests it anyway. No stacking context of its
	 * own, so each page takes its place among the panel's layers.
	 */
	.lives {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.lives iframe {
		position: absolute;
		z-index: 0;
		top: 0;
		left: 0;
		border: 0;
		transform-origin: 0 0;
	}
	.lives iframe.on {
		z-index: 3;
	}
	.loading {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		color: var(--c-muted);
	}
	/* opaque, over the live pages waiting behind them (.lives) */
	.panel {
		position: relative;
		z-index: 1;
		flex: 1;
		display: flex;
		flex-direction: column;
		background: var(--c-surface);
	}
	pre {
		font-family: var(--font-inside);
		font-size: var(--text-pixel-read);
		line-height: var(--text-pixel-read--line-height);
		padding: 16px;
		white-space: pre-wrap;
		word-break: break-word;
		min-height: 96px;
		flex: 1;
		color: var(--c-ink);
		background: var(--c-bg);
	}
	.copy {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		width: 100%;
		min-height: 56px;
		padding: 16px;
		border-top: 1px solid var(--c-ink);
		background: var(--c-ink);
		color: var(--c-bg);
		font-weight: 700;
		font-size: 1.125rem;
		letter-spacing: -0.01em;
		text-align: left;
	}
	@media (hover: hover) {
		.copy:hover span {
			text-decoration: underline;
			text-decoration-thickness: 2px;
			text-underline-offset: 4px;
		}
	}
	@media (hover: none) {
		.copy:active span {
			text-decoration: underline;
			text-decoration-thickness: 2px;
			text-underline-offset: 4px;
		}
	}
	.copy:active {
		transform: translate(1px, 1px);
	}
	.copy :global(svg) {
		flex: none;
	}
	.foot {
		position: relative;
		z-index: 1;
		background: var(--c-surface);
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 16px;
		padding: 8px 16px;
		border-top: 1px solid var(--c-ink);
	}
	.hints {
		display: grid;
	}
	.hint {
		grid-area: 1 / 1;
		text-transform: none;
		font-size: var(--text-pixel-read);
		line-height: var(--text-pixel-read--line-height);
	}
	.hint:not(.on) {
		visibility: hidden;
	}
	/* a phone: one button under its label that copies the prompt; the tabs, the text and
	   the hints wait for a wider screen, where an agent is at hand (Carlos, 26 Dec 2026) */
	@media (max-width: 43.98rem) {
		.tabs,
		pre,
		.foot {
			display: none;
		}
		/* outlined like the hero's second button, its type and height too: filled with ink it
		   weighed as much as the first, which leads (Carlos, 27 Dec 2026) */
		.agent {
			box-shadow: 4px 4px 0 var(--c-ink);
		}
		.copy {
			border-top: 0;
			min-height: 48px;
			padding: 12px 16px;
			font-size: 1rem;
			background: var(--c-bg);
			color: var(--c-ink);
		}
	}
</style>
