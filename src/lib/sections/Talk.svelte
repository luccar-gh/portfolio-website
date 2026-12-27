<script lang="ts">
	import SectionHead from './SectionHead.svelte';
	import { transport, type ChatMessage } from '#lib/chat/index.ts';
	import { profile } from '#lib/content/profile.ts';
	import { icons } from '#lib/design/icons.ts';
	import Favorites from './Favorites.svelte';

	import { size } from '#lib/design/size.ts';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { download } from '#lib/pixel/sprites.ts';
	// a file that is not in yet comes as href null: the button waits (server/docs.ts)
	type Doc = { label: string; href: string | null; kind: string; kb: number | null };
	let { documents }: { documents: Doc[] } = $props();

	let section = $state<HTMLElement>();
	let log = $state<HTMLElement>();
	let input = $state('');
	let busy = $state(false);
	let messages = $state<ChatMessage[]>([]);

	const suggestions = [
		'What do you do?',
		'Are you available?',
		'How is this site built?',
		"What can't AI do?"
	];

	async function ask(text: string) {
		const q = text.trim();
		if (!q || busy) return;
		input = '';
		messages.push({ role: 'user', content: q });
		messages.push({ role: 'assistant', content: '' });
		const reply = messages[messages.length - 1];
		busy = true;
		try {
			for await (const chunk of transport.send(messages.slice(0, -1))) reply.content += chunk;
		} catch {
			reply.content = `The chat didn't answer. Write to ${profile.email} instead.`;
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		void messages.length;
		void messages.at(-1)?.content;
		log?.scrollTo({ top: log.scrollHeight });
	});
</script>

<section id="talk" class="talk" data-section data-x="Talk" bind:this={section}>
	<div class="wrap">
		<SectionHead n="07" title="Let's talk" {section} />

		<div class="cols body">
			<div class="chatcol col-span-4 md:col-span-8 lg:col-span-7">
				<div class="chat" data-x="Chat">
					<div class="bar pixel">
						<span>Ask the portfolio</span>
						<span class="mode">
							<span class={['dot', { live: transport.id !== 'offline' }]}></span>{transport.label}
						</span>
					</div>
					<!-- a log: polite announcements, and a scroll box keyboards can reach -->
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
					<div
						class="log"
						bind:this={log}
						role="log"
						aria-label="Conversation"
						tabindex="0"
						aria-busy={busy}
					>
						{#if messages.length === 0}
							<p class="pixel empty">
								{transport.id === 'offline'
									? "No LLM plugged in yet, so I only know what's on this page."
									: "An open model. It only knows what's on this page."}
							</p>
						{/if}
						{#each messages as m, i (i)}
							<div class="msg {m.role}">
								<span class="pixel who">{m.role === 'user' ? 'you' : 'page'}</span>
								<p class="txt">{m.content || '…'}</p>
							</div>
						{/each}
					</div>
					<div class="sugg">
						{#each suggestions as s (s)}
							<!-- aria-disabled, not disabled: a disabled button drops the focus on the page -->
							<button class="pixel chip" onclick={() => ask(s)} aria-disabled={busy}>{s}</button>
						{/each}
					</div>
					<form
						class="inp"
						onsubmit={(e) => {
							e.preventDefault();
							ask(input);
							// back to the field, ready for the next question
							document.getElementById('chat-q')?.focus();
						}}
					>
						<label for="chat-q" class="pixel prompt">
							<span aria-hidden="true">&gt;</span><span class="sr-only">
								Ask the portfolio a question
							</span>
						</label>
						<input
							id="chat-q"
							bind:value={input}
							placeholder="Type a question"
							autocomplete="off"
							maxlength="400"
						/>
						<button class="pxbtn" aria-disabled={busy || !input.trim()}>Send</button>
					</form>
				</div>
			</div>

			<div class="contact col-span-4 md:col-span-8 lg:col-span-4 lg:col-start-9">
				<p class="lead">Or ask the human.</p>
				<a class="mail" href="mailto:{profile.email}">
					<span>{profile.email.split('@')[0]}@</span><wbr /><span>
						{profile.email.split('@')[1]}
					</span>
				</a>
				<ul class="links">
					{#each profile.links as l (l.href)}
						<li>
							<a href={l.href} target="_blank" rel="noopener" aria-label={l.label} title={l.label}>
								<svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[l.icon]} /></svg>
							</a>
						</li>
					{/each}
				</ul>
				<!-- the CV, the portfolio and the cover letter: a download each, or dashed and waiting until the file is in -->
				<!-- #documents: where Work's "more in my portfolio" lands while the PDF is not in -->
				<ul class="docs" id="documents">
					{#each documents as d (d.label)}
						<li>
							{#if d.href && d.kb !== null}
								<a class="doc" href={d.href} download title="{d.label}, {d.kind}, {size(d.kb)}">
									<span class="nm">{d.label}</span>
									<!-- the arrow and the size: one line even in a third of a phone -->
									<span class="foot">
										<span class="ic">
											<Pixels map={download} colors={{ x: 'currentColor' }} size={2} />
										</span>
										<span class="pixel meta">
											<span class="sr-only">{d.kind}, </span>{size(d.kb)}
										</span>
									</span>
								</a>
							{:else}
								<span class="doc waiting">
									<span class="nm">{d.label}</span>
									<span class="foot"><span class="pixel meta">Soon</span></span>
								</span>
							{/if}
						</li>
					{/each}
				</ul>
				<div class="langs">
					<h3 class="pixel">Languages I speak</h3>
					<ul>
						{#each profile.languages as l (l.name)}
							<li><span class="ln">{l.name}</span> <span class="pixel lv">{l.level}</span></li>
						{/each}
					</ul>
				</div>
				<!-- an extra for whoever wants to know a bit more; its bottom lines up with the chat's -->
				<div class="faves-slot" data-x="Favorites">
					<Favorites />
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	.talk {
		position: relative;
		padding-block: var(--section-pad);
	}
	.body {
		row-gap: calc(var(--spacing) * 8);
	}
	.chat {
		border: 1px solid var(--c-ink);
		background: var(--c-surface);
		box-shadow: 6px 6px 0 var(--c-ink);
	}
	.bar {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		padding: 8px 16px;
		background: var(--c-ink);
		color: var(--c-bg);
	}
	.mode {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		text-transform: none;
	}
	/* on the ink bar an accent can vanish (yellow on ink is 1:1 in Gelb), so the dot is
	   drawn in the bar's own ground: hollow while offline, filled when live */
	.dot {
		width: 8px;
		height: 8px;
		box-sizing: border-box;
		border: 1px solid var(--c-bg);
	}
	.dot.live {
		background: var(--c-bg);
	}
	.log {
		height: 320px;
		overflow-y: auto;
		padding: 16px;
		display: flex;
		flex-direction: column;
		gap: 16px;
		background: var(--c-bg);
	}
	.empty {
		color: var(--c-muted);
		text-transform: none;
		max-width: 48ch;
	}
	.msg {
		display: grid;
		grid-template-columns: 40px 1fr;
		gap: 12px;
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
		font-size: 0.9375rem;
		line-height: 1.5rem;
	}
	/* the page answers in the machine's voice, at the pixel size so the face stays crisp */
	.msg.assistant .txt {
		font-family: var(--font-inside);
		font-size: var(--text-pixel);
		line-height: 20px;
	}
	.sugg {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 12px 16px;
		border-top: 1px solid var(--c-line);
	}
	.chip[aria-disabled='true'] {
		opacity: 0.4;
		pointer-events: none;
	}
	.chip {
		padding: 4px 8px;
		border: 1px solid var(--c-ink);
		text-transform: none;
		color: var(--c-ink);
	}
	/* stacked on a phone, so they grow for real: 42px, a finger each */
	@media (pointer: coarse) {
		.chip {
			padding-block: 12px;
		}
	}
	@media (hover: hover) {
		.chip:hover {
			background: var(--c-ink);
			color: var(--c-bg);
		}
	}
	@media (hover: none) {
		.chip:active {
			background: var(--c-ink);
			color: var(--c-bg);
		}
	}
	.inp {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 12px 16px;
		border-top: 1px solid var(--c-ink);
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
		font-size: var(--text-pixel);
		color: var(--c-ink);
	}
	/* under 16px, iOS zooms the whole page into a field when it gets the focus */
	@media (pointer: coarse) {
		input {
			font-size: 16px;
		}
	}
	input::placeholder {
		color: var(--c-muted);
	}
	.inp:focus-within {
		outline: 2px solid var(--c-redline);
		outline-offset: -2px;
	}
	.lead {
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		color: var(--c-muted);
	}
	.mail {
		display: inline-block;
		margin-top: 8px;
		font-family: var(--font-outside-display);
		font-weight: 760;
		font-size: clamp(1.5rem, 2.2vw, 2rem);
		line-height: 1.15;
		letter-spacing: -0.02em;
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 0.15em;
		max-width: 100%;
	}
	/* the address breaks at the @ if it must, never inside a word */
	.mail span {
		white-space: nowrap;
	}
	@media (hover: hover) {
		.mail:hover {
			text-decoration-thickness: 4px;
		}
	}
	@media (hover: none) {
		.mail:active {
			text-decoration-thickness: 4px;
		}
	}
	.links {
		list-style: none;
		margin-top: calc(var(--spacing) * 3);
		display: flex;
		gap: 8px;
		/* the 40 px targets line up with the text above, not their own padding */
		margin-left: -8px;
	}
	.links a {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		color: var(--c-ink);
	}
	@media (hover: hover) {
		.links a:hover {
			background: var(--c-surface);
		}
	}
	@media (hover: none) {
		.links a:active {
			background: var(--c-surface);
		}
	}
	.links svg {
		width: 24px;
		height: 24px;
		fill: currentColor;
	}
	/* the three files side by side, one short tile each: the name, and under it the size
	   and the arrow, or Soon (Carlos, 26 Dec 2026, in place of a column of three rows) */
	.docs {
		list-style: none;
		margin-top: calc(var(--spacing) * 3);
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		/* 2u apart, a phone too (Carlos, 27 Dec 2026) */
		gap: calc(var(--spacing) * 2);
	}
	/* a phone: margin to margin, whatever its width (Carlos, 27 Dec 2026); wider, a third
	   of the column is too long a tile, so the three keep to 26rem */
	@media (min-width: 44rem) {
		.docs {
			max-width: 26rem;
		}
	}
	.docs > li {
		display: grid;
	}
	.doc {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 4px;
		padding: 8px 12px;
		border: 1px solid var(--c-ink);
		background: var(--c-bg);
		color: var(--c-ink);
		text-decoration: none;
		box-shadow: 3px 3px 0 var(--c-ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.doc {
			transition:
				transform 120ms steps(2),
				box-shadow 120ms steps(2);
		}
	}
	a.doc:focus-visible {
		transform: translate(-2px, -2px);
		box-shadow: 5px 5px 0 var(--c-ink);
	}
	@media (hover: hover) {
		a.doc:hover {
			transform: translate(-2px, -2px);
			box-shadow: 5px 5px 0 var(--c-ink);
		}
	}
	@media (hover: none) {
		a.doc:active {
			transform: translate(2px, 2px);
			box-shadow: 1px 1px 0 var(--c-ink);
		}
	}
	.doc .nm {
		font-weight: 700;
		font-size: 0.9375rem;
		line-height: 1.25rem;
		letter-spacing: -0.01em;
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 8px;
		white-space: nowrap;
	}
	.doc .meta {
		color: var(--c-muted);
	}
	.doc .ic {
		display: grid;
	}
	/* a phone: the tiles are a third of 327 px less the gaps, so a little less padding and a
	   name a pixel smaller keep Cover letter on one line */
	@media (max-width: 43.98rem) {
		.doc {
			padding: 8px;
		}
		.doc .nm {
			font-size: 0.875rem;
		}
	}
	/* under 375 px (a 360 or 320 phone) 2u leaves no room for the names: back to 1u */
	@media (max-width: 23.43rem) {
		.docs {
			gap: var(--spacing);
		}
	}
	/* not in yet: dashed like the locked sixth swatch, flat, nothing to press */
	.doc.waiting {
		border-style: dashed;
		border-color: var(--c-muted);
		color: var(--c-muted);
		box-shadow: none;
	}
	.langs {
		margin-top: calc(var(--spacing) * 4);
	}
	.langs h3 {
		color: var(--c-muted);
	}
	.langs ul {
		list-style: none;
		margin-top: 8px;
		display: grid;
		gap: 4px;
	}
	.ln {
		font-weight: 600;
	}
	.lv {
		color: var(--c-muted);
	}
	.faves-slot {
		margin-top: calc(var(--spacing) * 4);
		max-width: 26rem;
		min-width: 0;
	}
	/* beside each other, the chat and the column next to it end on the same line: the chat
	   grows its log to the row's height, and the machine sits at the column's foot */
	@media (min-width: 60rem) {
		.chatcol {
			display: flex;
		}
		.chat {
			flex: 1;
			display: flex;
			flex-direction: column;
		}
		/* a 0 px basis, not 0%: the log fills the row but never sets its height, so new
		   answers scroll inside it and the box keeps its size */
		.log {
			flex: 1 1 0px;
			height: auto;
			min-height: 320px;
		}
		.contact {
			display: flex;
			flex-direction: column;
		}
		.faves-slot {
			margin-top: auto;
			padding-top: calc(var(--spacing) * 4);
		}
	}
	.muted {
		color: var(--c-muted);
	}

	/*
	 * A phone: the short version. The four questions all show at once, two to a row,
	 * nothing to swipe, under a log with room to read (Carlos, 26 Dec 2026), the whole
	 * chat on one screen; the languages stay one under another, and the favorites
	 * machine waits for a wider screen.
	 */
	@media (max-width: 43.98rem) {
		.body {
			row-gap: calc(var(--spacing) * 5);
		}
		/* room for a few answers before it scrolls, and the box still fits one screen */
		.log {
			height: auto;
			min-height: 240px;
			max-height: 400px;
		}
		.sugg {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			padding: 12px;
			gap: 8px;
		}
		.chip {
			min-height: 40px;
			padding-inline: 8px;
			text-align: center;
		}
		.faves-slot {
			display: none;
		}
	}
</style>
