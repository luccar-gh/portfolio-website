<!--
	The chat behind the ruler, on a desktop (Carlos, 29 Dec 2026): a column on the left of
	the window, the page beside it like an editor's canvas. The ruler opens it (a drag or a
	click), and so does Kai, the companion, who lives on its question field while it is
	open. The conversation is conversation.svelte.ts. Its width is the ruler's business
	(state/side.svelte.ts); Escape, the cross or a click on Kai shuts it. No suggested
	questions: the field alone, Kai on it (Carlos, 29 Dec 2026). Dictation and voice are
	there, switched off, until a model that does them well is plugged in.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { side } from '#lib/state/side.svelte.ts';
	import { transport } from './index.ts';
	import { conversation } from './conversation.svelte.ts';

	let ready = $state(false);
	let panel = $state<HTMLElement>();
	let log = $state<HTMLElement>();
	let field = $state<HTMLInputElement>();
	let input = $state('');
	const CROSS = ['x...x', '.x.x.', '..x..', '.x.x.', 'x...x'];
	/** a microphone on its stand, and a voice as bars of sound */
	const MIC = [
		'..xxx..',
		'..xxx..',
		'..xxx..',
		'x.xxx.x',
		'x.xxx.x',
		'.x...x.',
		'..xxx..',
		'...x...',
		'.xxxxx.'
	];
	const VOICE = [
		'....x....',
		'..x.x.x..',
		'x.x.x.x.x',
		'x.x.x.x.x',
		'x.x.x.x.x',
		'..x.x.x..',
		'....x....'
	];

	onMount(() => {
		ready = true;
		// narrower than a desktop there is no ruler, so no chat behind it
		const wide = matchMedia('(min-width: 60rem)');
		const narrow = () => {
			if (!wide.matches && side.open) side.hide();
		};
		wide.addEventListener('change', narrow);
		return () => wide.removeEventListener('change', narrow);
	});

	/* opened by a click or a key: the question field takes the focus */
	$effect(() => {
		if (!side.open || !side.focus || !field) return;
		field.focus({ preventScroll: true });
		side.focus = false;
	});

	/* a new line: the log shows its end */
	$effect(() => {
		void conversation.messages.length;
		void conversation.messages.at(-1)?.content;
		log?.scrollTo({ top: log.scrollHeight });
	});

	function ask(text: string) {
		if (!text.trim() || conversation.busy) return;
		input = '';
		void conversation.ask(text);
	}
</script>

<!-- Escape inside the chat shuts it -->
<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape' && side.open && panel?.contains(document.activeElement)) side.hide(true);
	}}
/>

{#if ready}
	<aside
		id="side-chat"
		class={['side', { open: side.open }]}
		aria-label="Kai"
		inert={!side.open}
		data-x="Chat"
		data-no-palette
		bind:this={panel}
	>
		<div class="inner">
			<div class="head pixel">
				<span class="name">Kai</span>
				<span class="mode">
					<span class={['dot', { live: transport.id !== 'offline' }]}></span>{transport.label}
				</span>
				<button
					class="shut"
					aria-label="Shut the chat"
					data-sfx="none"
					onclick={() => side.hide(true)}
				>
					<Pixels map={CROSS} colors={{ x: 'currentColor' }} size={2} />
				</button>
			</div>
			<!-- a log: polite announcements, and a scroll box keyboards can reach -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div
				class="log"
				bind:this={log}
				role="log"
				aria-label="Conversation with Kai"
				tabindex="0"
				aria-busy={conversation.busy}
			>
				<!-- Carlos introduces it in his own voice, then Kai says what it knows in the machine's -->
				<p class="intro">This is Kai, my agent. He can answer questions about me.</p>
				<div class="msg assistant">
					<span class="pixel who">kai</span>
					<p class="txt">
						{transport.id === 'offline'
							? "No LLM plugged in yet, so I only know what's on this page."
							: "I run on an open model, and I only know what's on this page."}
					</p>
				</div>
				{#each conversation.messages as m, i (i)}
					<div class="msg {m.role}">
						<span class="pixel who">{m.role === 'user' ? 'you' : 'kai'}</span>
						<p class="txt">{m.content || '…'}</p>
					</div>
				{/each}
			</div>
			<!-- Kai stands on this field's top edge (companion/Companion.svelte) -->
			<form
				class="inp"
				data-perch
				onsubmit={(e) => {
					e.preventDefault();
					if (conversation.busy) conversation.rush();
					else ask(input);
					field?.focus();
				}}
			>
				<label for="side-q" class="pixel prompt">
					<span aria-hidden="true">&gt;</span><span class="sr-only">Ask Kai a question</span>
				</label>
				<input
					id="side-q"
					bind:this={field}
					bind:value={input}
					placeholder="Ask something"
					autocomplete="off"
					maxlength="400"
				/>
				<!-- off until a model does them well: there, and said to be off, never pretending -->
				<button
					type="button"
					class="tool"
					aria-label="Dictate a question, not yet"
					title="Dictation, not yet"
					aria-disabled="true"
					data-sfx="none"
				>
					<Pixels map={MIC} colors={{ x: 'currentColor' }} size={2} />
				</button>
				<button
					type="button"
					class="tool"
					aria-label="Talk with Kai by voice, not yet"
					title="Voice, not yet"
					aria-disabled="true"
					data-sfx="none"
				>
					<Pixels map={VOICE} colors={{ x: 'currentColor' }} size={2} />
				</button>
				<button class="pxbtn" aria-disabled={conversation.busy || !input.trim()}>Send</button>
			</form>
		</div>
	</aside>
{/if}

<style>
	/* under the nav, which stays across the whole window */
	.side {
		position: fixed;
		top: calc(var(--spacing) * 8 + 1px);
		bottom: 0;
		left: 0;
		width: var(--side);
		z-index: 45;
		display: none;
		overflow: hidden;
		/* what happens inside never lays out the page, so a frame of the glide stays cheap */
		contain: layout paint;
		visibility: hidden;
		background: var(--c-surface);
		color: var(--c-ink);
	}
	@media (min-width: 60rem) {
		.side {
			display: block;
		}
	}
	.side.open {
		visibility: visible;
	}
	/* opening or shutting, it glides with the ruler (layout.css); shutting, it stays in
	   sight until the ruler is back over it */
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .side {
			transition: width var(--side-ms) var(--side-ease);
		}
		:global(html.side-moving) .side:not(.open) {
			transition:
				width var(--side-ms) var(--side-ease),
				visibility 0s linear var(--side-ms);
		}
	}
	/* never narrower than its least width inside: while it opens, the edge uncovers it */
	.inner {
		display: flex;
		flex-direction: column;
		height: 100%;
		width: 100%;
		min-width: 280px;
	}
	/* as tall as the nav beside it, on the same line */
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
		height: calc(var(--spacing) * 8 + 1px);
		padding: 0 8px 0 16px;
		border-bottom: 1px solid var(--c-line);
		flex: none;
	}
	.name {
		color: var(--c-ink);
	}
	.mode {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin-right: auto;
		color: var(--c-muted);
		text-transform: none;
	}
	/* hollow while offline, filled when a model answers */
	.dot {
		width: 8px;
		height: 8px;
		box-sizing: border-box;
		border: 1px solid currentColor;
	}
	.dot.live {
		background: currentColor;
	}
	.shut {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		color: var(--c-ink);
	}
	/* the cross answers by itself, as a mark alone does, no square under it (Carlos,
	   29 Dec 2026): it lifts 2 px */
	@media (prefers-reduced-motion: no-preference) {
		.shut :global(svg) {
			transition: translate 120ms steps(2);
		}
	}
	@media (hover: hover) {
		.shut:hover :global(svg) {
			translate: 0 -2px;
		}
	}
	.shut:active :global(svg) {
		translate: 0 1px;
	}
	/* room at the end for Kai, who stands on the field just below */
	.log {
		flex: 1 1 0px;
		min-height: 0;
		overflow-y: auto;
		padding: 16px 16px calc(var(--spacing) * 8);
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	/* Carlos, in his own voice: who Kai is, before anything is asked */
	.intro {
		font-size: 1rem;
		line-height: 1.5rem;
		text-wrap: pretty;
	}
	.msg {
		display: grid;
		grid-template-columns: 32px 1fr;
		gap: 8px;
	}
	.who {
		color: var(--c-muted);
		padding-top: 4px;
	}
	.msg.user .who {
		color: var(--c-ink);
	}
	.txt {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		font-size: 0.9375rem;
		line-height: 1.5rem;
	}
	/* Kai answers in the machine's voice, at the size it reads at */
	.msg.assistant .txt {
		font-family: var(--font-inside);
		font-size: var(--text-pixel-read);
		line-height: var(--text-pixel-read--line-height);
	}
	/* dictation and voice: in their place, faded, nothing to press yet */
	.tool {
		display: grid;
		place-items: center;
		flex: none;
		width: 24px;
		height: 32px;
		color: var(--c-muted);
		opacity: 0.5;
		cursor: not-allowed;
	}
	/* the two side by side, so the field keeps its room in the narrowest column */
	.tool + .tool {
		margin-left: -8px;
	}
	.inp {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 12px 16px;
		border-top: 1px solid var(--c-ink);
		background: var(--c-bg);
		flex: none;
	}
	.inp:focus-within {
		outline: 2px solid var(--c-redline);
		outline-offset: -2px;
	}
	.prompt {
		color: var(--c-muted);
	}
	input {
		flex: 1;
		min-width: 0;
		background: transparent;
		border: 0;
		outline: none;
		font-family: var(--font-inside);
		font-size: var(--text-pixel-read);
		color: var(--c-ink);
	}
	input::placeholder {
		color: var(--c-muted);
	}
	@media print {
		.side {
			display: none;
		}
	}
</style>
