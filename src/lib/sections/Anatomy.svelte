<script lang="ts">
	import SectionHead from './SectionHead.svelte';
	import StackLayers, { type Layer } from './StackLayers.svelte';
	import Spec from '#lib/clear/Spec.svelte';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { minus, plus, shape } from '#lib/pixel/sprites.ts';
	import { renderedFamily } from '#lib/clear/measure.ts';
	import { contrast, DRIFT, seen, type Palette } from '#lib/design/palettes.ts';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { phone } from '#lib/state/phone.svelte.ts';
	import { clear } from '#lib/state/clear.svelte.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';
	import { designSystem, sourceUrl } from '#lib/content/stack.ts';
	import type { Codebase } from '#lib/server/codebase.ts';
	import { human } from '#lib/content/human.ts';
	import { budget, secondsOn } from '#lib/content/budget.ts';

	type StackRow = { pkg: string; name: string; layer: string; why: string; version: string | null };
	type Props = {
		stack: StackRow[];
		build: { at: string; node: string; pnpm: string | null };
		/** read from the source at build time (src/lib/server/codebase.ts) */
		code: Codebase;
	};
	let { stack, build, code }: Props = $props();

	let section = $state<HTMLElement>();
	let samples = $state<HTMLElement[]>([]);
	let monoSample = $state<HTMLElement>();

	// the code stack, top to bottom: what you see on the page sits on what builds it
	const ORDER = [
		'Tests',
		'Type',
		'3D',
		'Styling',
		'Framework',
		'UI',
		'Language',
		'Build',
		'Runtime'
	];
	const layers: Layer[] = $derived(
		[
			...stack.map((s) => ({ id: s.pkg, ...s })),
			{
				id: 'node',
				name: build.pnpm ? 'Node + pnpm' : 'Node.js',
				layer: 'Runtime',
				version: build.pnpm ? `${build.node} / ${build.pnpm}` : build.node,
				why: 'Build only. What ships is static HTML, no server.'
			}
		].sort((a, b) => ORDER.indexOf(a.layer) - ORDER.indexOf(b.layer))
	);

	// ---- measured in the visitor's browser, after mount ----

	type Metrics = { kb: number; requests: number; fonts: string[] };
	let metrics = $state<Metrics | null>(null);
	function measure() {
		const nav = performance.getEntriesByType('navigation')[0] as
			PerformanceNavigationTiming | undefined;
		const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
		const all = [...(nav ? [nav] : []), ...res];
		metrics = {
			kb: Math.round(all.reduce((s, e) => s + (e.transferSize || 0), 0) / 1024),
			requests: all.length,
			fonts: [
				...new Set(
					[...document.fonts]
						.filter((f) => f.status === 'loaded')
						.map((f) => f.family.replace(/["']/g, ''))
				)
			]
		};
	}

	type Sys = {
		cols: number;
		gap: number;
		unit: number;
		grotesk: string;
		mono: string;
		reduced: boolean;
	};
	let sys = $state<Sys | null>(null);
	function measureSys() {
		const cols = document.querySelector('.wrap .cols');
		const cs = cols ? getComputedStyle(cols) : null;
		const probe = document.createElement('div');
		probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--spacing)';
		document.body.append(probe);
		const unit = probe.getBoundingClientRect().width;
		probe.remove();
		const pixel = document.querySelector('.pixel');
		sys = {
			cols: cs ? cs.gridTemplateColumns.split(' ').filter(Boolean).length : 0,
			gap: cs ? Math.round(parseFloat(cs.columnGap)) : 0,
			unit: Math.round(unit),
			grotesk: renderedFamily(getComputedStyle(document.body).fontFamily),
			mono: pixel ? renderedFamily(getComputedStyle(pixel).fontFamily) : '',
			reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
		};
	}

	type Audit = {
		targets: number;
		minW: number;
		minH: number;
		headings: number;
		media: number;
		labelled: number;
		lang: string;
	};
	let a11y = $state<Audit | null>(null);
	function audit() {
		const els = [
			...document.querySelectorAll<HTMLElement>(
				'a[href], button, input, select, textarea, summary, [role="button"]'
			)
		].filter((e) => {
			const r = e.getBoundingClientRect();
			// inline links in running text are exempt from the target size rule
			return (
				r.width && r.height && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline')
			);
		});
		const rects = els.map((e) => e.getBoundingClientRect());
		const smallest = rects.reduce(
			(m, r) => (Math.min(r.width, r.height) < Math.min(m.width, m.height) ? r : m),
			rects[0] ?? new DOMRect()
		);
		const media = [...document.querySelectorAll('img, canvas, svg[role="img"]')].filter(
			(m) => !m.closest('[aria-hidden="true"]')
		);
		a11y = {
			targets: els.length,
			minW: Math.round(smallest.width),
			minH: Math.round(smallest.height),
			headings: document.querySelectorAll('h1, h2, h3, h4').length,
			media: media.length,
			// labelled itself, by its fallback text, or by a labelled role="img" around it
			labelled: media.filter(
				(m) =>
					m.getAttribute('alt') ||
					m.getAttribute('aria-label') ||
					m.textContent?.trim() ||
					m.parentElement?.closest('[role="img"][aria-label]')
			).length,
			lang: document.documentElement.lang || 'missing'
		};
	}

	$effect(() => {
		const later = () =>
			setTimeout(() => {
				measure();
				audit();
			}, 300);
		if (document.readyState === 'complete') later();
		else addEventListener('load', later, { once: true });
		document.fonts.ready.then(measureSys);
		const mq = matchMedia('(prefers-reduced-motion: reduce)');
		addEventListener('resize', measureSys);
		mq.addEventListener('change', measureSys);
		return () => {
			removeEventListener('resize', measureSys);
			mq.removeEventListener('change', measureSys);
		};
	});

	/*
	 * The code stack's own measurements, taken in this browser each time a layer is
	 * pulled, since the 3D scenes and some fonts arrive later than the page
	 */
	type Live = {
		/** KB each family downloaded, null when the device had it */
		fonts: { grotesk: number | null; mono: number | null };
		/** three.js's revision once it has loaded, null before */
		three: string | null;
		scenes: number;
		rules: number;
		js: number;
		pixelPx: number;
	};
	let live = $state<Live | null>(null);
	function measureCode() {
		const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
		// a file's size, once per file: a revalidated or cached fetch is listed again with a tiny size
		const kb = (re: RegExp) => {
			const files = new Map<string, number>();
			for (const r of res.filter((r) => re.test(r.name))) {
				files.set(r.name, Math.max(files.get(r.name) ?? 0, r.encodedBodySize || r.transferSize));
			}
			return files.size ? Math.round([...files.values()].reduce((s, n) => s + n, 0) / 1024) : null;
		};
		let rules = 0;
		const visit = (list: CSSRuleList) => {
			for (const r of list) {
				rules++;
				if ('cssRules' in r) visit((r as CSSGroupingRule).cssRules);
			}
		};
		for (const sheet of document.styleSheets) {
			try {
				visit(sheet.cssRules);
			} catch {
				// a sheet from another origin can't be read; this page has none
			}
		}
		const pixel = document.querySelector('.pixel');
		live = {
			fonts: { grotesk: kb(/schibsted-grotesk.*\.woff2/), mono: kb(/departure-mono.*\.woff2/) },
			three: (window as { __THREE__?: string }).__THREE__ ?? null,
			scenes: document.querySelectorAll('[data-x="SculptureStage"] canvas, .globe canvas').length,
			rules,
			js: res.filter((r) => /\.js(\?|$)/.test(r.name)).length,
			pixelPx: pixel ? Math.round(parseFloat(getComputedStyle(pixel).fontSize)) : 0
		};
	}

	// contrast is read from the palettes themselves, the same numbers the unit test checks.
	// Negativ joins the table once it is found, at the worst step of its drift.
	const worst = (p: Palette, a: string, b: string) =>
		p.negative
			? Math.min(...Array.from({ length: DRIFT.steps }, (_, k) => contrast(seen(a, k), seen(b, k))))
			: contrast(a, b);
	const ratios = $derived(
		palette.list.map((p) => ({
			id: p.id,
			name: p.name,
			ink: worst(p, p.colors.ink, p.colors.bg),
			muted: worst(p, p.colors.muted, p.colors.bg)
		}))
	);
	/** a palette's colors as the page shows them: Negativ through its negative */
	const look = (p: Palette, c: string) => (p.negative ? seen(c) : c);
	const minRatio = $derived(Math.min(...ratios.flatMap((r) => [r.ink, r.muted])));
	const grade = (r: number) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : 'fail');

	$effect(() => phone.watch());

	// the back of the pile: words from content, values measured
	const design: Layer[] = $derived(
		designSystem.map((d) => ({
			id: d.id,
			layer: d.layer,
			name: d.name,
			why: phone.on && 'phone' in d ? d.phone : d.why,
			version:
				{
					motion: sys && (sys.reduced ? 'reduced' : 'full'),
					sound: sfx.on ? 'on' : 'muted',
					clear: phone.on ? 'not on phones' : clear.on ? 'on' : 'off',
					shape: `${human.skills.length} shapes`,
					grotesk: sys?.grotesk,
					mono: sys?.mono,
					color: `${palette.list.length} palettes`,
					contrast: `min ${minRatio.toFixed(1)}:1`,
					access: a11y && `${Math.min(a11y.minW, a11y.minH)}px min tap`,
					weight: weighed ? `${weighed.kb} of ${budget.kb} KB` : `max ${budget.kb} KB`,
					space: sys && `${sys.unit}px`,
					grid: sys && `${sys.cols} col`
				}[d.id] || null
		}))
	);

	type Side = 'front' | 'back';
	let side = $state<Side>('front');
	// a phone: the pile waits behind one row, like the manifesto (Carlos, 26 Dec 2026);
	// wider screens always show it and have no row
	let shut = $state(true);
	const pile = $derived(side === 'front' ? layers : design);
	let picked = $state<Record<Side, number | null>>({ front: null, back: null });
	const selected = $derived(
		picked[side] ??
			Math.max(
				0,
				side === 'front'
					? layers.findIndex((l) => l.layer === 'Framework')
					: design.findIndex((l) => l.id === 'grotesk')
			)
	);
	const current = $derived(pile[selected]);

	/* the detail is as tall as the pile and scrolls inside: a new layer starts at its top */
	let specimen = $state<HTMLElement>();
	$effect(() => {
		void current;
		if (specimen) specimen.scrollTop = 0;
	});

	/* the weight the build measured (scripts/check-weight.ts), fetched only when asked */
	type Weighed = { kb: number; limitKb: number; seconds: number; parts: Record<string, number> };
	let weighed = $state<Weighed | null>(null);
	let askedWeight = false;
	$effect(() => {
		if (side === 'front' && current) measureCode();
	});
	$effect(() => {
		const wants =
			side === 'back'
				? current?.id === 'weight'
				: current?.layer === 'Build' || current?.layer === 'Styling';
		if (!wants || askedWeight) return;
		askedWeight = true;
		fetch('/weight.json')
			.then((r) => (r.ok ? r.json() : null))
			.then((j: Weighed | null) => (weighed = j && typeof j.kb === 'number' ? j : null))
			.catch(() => {});
	});
	const motionNote = designSystem[0];

	const typeScale = [
		{ token: 'small', cls: 'text-small', text: 'Meta and table cells' },
		{ token: 'body', cls: 'text-body', text: 'Paragraphs, the voice of the page' },
		{ token: 'lead', cls: 'text-lead', text: 'Intros and statements' },
		{ token: 'h3', cls: 'text-h3 font-bold', text: 'Item titles' },
		{ token: 'h2', cls: 'h2s', text: 'Sections' }
	];
	const spacing = [1, 2, 3, 4, 6, 8, 12, 16];
	// the shapes' order: blue circle, yellow triangle, red square
	const triad = ['blue', 'yellow', 'red'] as const;

	const built = $derived(
		new Date(build.at).toLocaleString('en-GB', {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Europe/Copenhagen'
		})
	);
</script>

<section id="anatomy" class="anatomy" data-section data-x="Anatomy" bind:this={section}>
	<div class="wrap">
		<!-- the opening line waits for a tablet: on a phone the fold under the title says it -->
		<SectionHead
			n="06"
			title="Anatomy of this page"
			lede="What this site is made of, read from the build and your browser, never typed by hand. Flip the pile for the design system."
			ledeClass="hidden md:block"
			{section}
		/>

		<button
			class="fold"
			aria-expanded={!shut}
			aria-controls="anatomy-body"
			data-sfx={shut ? 'open' : 'close'}
			onclick={() => (shut = !shut)}
		>
			<span class="fq">What this site is made of</span>
			<span class="ftoggle" aria-hidden="true">
				<Pixels map={shut ? plus : minus} colors={{ k: 'currentColor' }} size={3} />
			</span>
		</button>

		<div id="anatomy-body" class={['body', { shut }]}>
			<div class="cols pile">
				<div class="col-span-4 md:col-span-4 lg:col-span-6" data-x="StackLayers">
					<div class="kit" role="group" aria-label="Which side of the pile">
						<button
							class={['kbtn', { on: side === 'front' }]}
							aria-pressed={side === 'front'}
							onclick={() => (side = 'front')}
						>
							Code stack
						</button>
						<button
							class={['kbtn', { on: side === 'back' }]}
							aria-pressed={side === 'back'}
							onclick={() => (side = 'back')}
						>
							Design system
						</button>
					</div>
					<StackLayers
						front={layers}
						back={design}
						{side}
						label={side === 'front' ? 'The code stack' : 'The design system'}
						{selected}
						onselect={(i) => (picked[side] = i)}
					/>
				</div>

				<div class="detail col-span-4 md:col-span-4 lg:col-span-5 lg:col-start-8">
					<div class="card">
						<p class="pixel kick">
							Layer {String(selected + 1).padStart(2, '0')} of {pile.length} · {current.layer}
						</p>
						<h3 class="tname">{current.name}</h3>
						<p class="pixel tver">
							{current.version ?? (side === 'front' ? 'version not read' : 'measuring…')}
						</p>
						<p class="twhy">{current.why}</p>
					</div>

					{#if side === 'front'}
						<!-- what the pulled layer does on this very site, read from the source or measured here -->
						<div class="specimen" data-x="Specimen" bind:this={specimen}>
							{#if current.layer === 'Framework'}
								<p class="pixel sub2">{code.pages.length} pages, all written at build time</p>
								<ul class="paths pixel">
									{#each code.pages as url (url)}
										<li>
											<a class="link" href={url} data-sveltekit-reload={url.includes('.') || null}>
												{url}
											</a>
										</li>
									{/each}
								</ul>
							{:else if current.layer === 'UI'}
								<dl class="facts">
									<div>
										<dt class="pixel">components</dt>
										<dd>{code.components}</dd>
									</div>
									<div>
										<dt class="pixel">state made of runes</dt>
										<dd>{code.runes} files</dd>
									</div>
									<div>
										<dt class="pixel">svelte/store imports</dt>
										<dd>{code.stores}</dd>
									</div>
								</dl>
							{:else if current.layer === 'Language'}
								<dl class="facts">
									<div>
										<dt class="pixel">.ts files</dt>
										<dd>{code.ts.files}</dd>
									</div>
									<div>
										<dt class="pixel">lines</dt>
										<dd>{code.ts.lines.toLocaleString('en')}</dd>
									</div>
									<div>
										<dt class="pixel">components in TS</dt>
										<dd>{code.typed} of {code.scripted}</dd>
									</div>
								</dl>
								<p class="pixel sub2 then">Every word on this page comes from these</p>
								<ul class="paths pixel">
									{#each code.content as f (f)}<li>content/{f}</li>{/each}
								</ul>
							{:else if current.layer === 'Build'}
								{#if weighed}
									<p class="pixel sub2">First visit, as the build bundled it</p>
									<dl class="facts">
										<div>
											<dt class="pixel">JavaScript</dt>
											<dd>{Math.round(weighed.parts.js)} KB</dd>
										</div>
										<div>
											<dt class="pixel">fonts</dt>
											<dd>{Math.round(weighed.parts.fonts)} KB</dd>
										</div>
										<div>
											<dt class="pixel">HTML</dt>
											<dd>{Math.round(weighed.parts.html)} KB</dd>
										</div>
										<div>
											<dt class="pixel">CSS</dt>
											<dd>{Math.round(weighed.parts.css)} KB</dd>
										</div>
									</dl>
								{/if}
								{#if live}
									<p class="pixel muted later">
										{live.js} JavaScript files loaded on this visit so far
									</p>
								{/if}
							{:else if current.layer === 'Styling' && live}
								<dl class="facts">
									<div>
										<dt class="pixel">CSS rules</dt>
										<dd>{live.rules.toLocaleString('en')}</dd>
									</div>
									{#if weighed}<div>
											<dt class="pixel">CSS shipped</dt>
											<dd>{Math.round(weighed.parts.css)} KB</dd>
										</div>{/if}
								</dl>
								<p class="pixel sub2 then">The only colors Tailwind knows</p>
								<ul class="tw">
									{#each code.colors as c (c.name)}
										<li>
											<span class="sw" style:background={c.value}></span>
											<span class="pixel">{c.name}</span>
										</li>
									{/each}
								</ul>
							{:else if current.layer === '3D' && live}
								<dl class="facts">
									<div>
										<dt class="pixel">three.js here</dt>
										<dd>{live.three ? `r${live.three}` : 'Not yet'}</dd>
									</div>
									<div>
										<dt class="pixel">scenes running</dt>
										<dd>{live.scenes}</dd>
									</div>
								</dl>
								{#if !live.three}
									<p class="pixel muted later">It arrives when the car or the globe gets close.</p>
								{/if}
							{:else if current.id.includes('schibsted') && live && sys}
								<dl class="facts">
									<div>
										<dt class="pixel">your device shows</dt>
										<dd class="fonts">{sys.grotesk}</dd>
									</div>
									<div>
										<dt class="pixel">downloaded</dt>
										<dd>{live.fonts.grotesk === null ? 'Nothing' : `${live.fonts.grotesk} KB`}</dd>
									</div>
								</dl>
							{:else if current.id.includes('departure') && live}
								<dl class="facts">
									<div>
										<dt class="pixel">downloaded</dt>
										<dd>{live.fonts.mono === null ? 'Nothing' : `${live.fonts.mono} KB`}</dd>
									</div>
									<div>
										<dt class="pixel">set at</dt>
										<dd>{live.pixelPx} px</dd>
									</div>
								</dl>
							{:else if current.id === 'vitest'}
								<p class="pixel sub2">{code.unit.length} files of unit tests</p>
								<ul class="paths pixel">
									{#each code.unit as f (f)}<li>{f}</li>{/each}
								</ul>
							{:else if current.id === '@playwright/test'}
								<p class="pixel sub2">{code.e2e.length} things a real browser checks</p>
								<ol class="checks">
									{#each code.e2e as t (t)}<li>{t[0].toUpperCase() + t.slice(1)}</li>{/each}
								</ol>
							{:else if current.layer === 'Runtime'}
								<dl class="facts">
									<div>
										<dt class="pixel">this build</dt>
										<dd class="fonts">{built} CPH</dd>
									</div>
									<div>
										<dt class="pixel">node</dt>
										<dd class="fonts">{build.node}</dd>
									</div>
									{#if sourceUrl}<div>
											<dt class="pixel">source</dt>
											<dd class="fonts">
												<a class="link" href={sourceUrl}>{sourceUrl.replace(/^https?:\/\//, '')}</a>
											</dd>
										</div>{/if}
								</dl>
								<p class="pixel sub2 then">What pnpm build runs</p>
								<code class="pixel cmd">{code.build}</code>
							{/if}
						</div>
					{:else}
						<!-- the specimen for the pulled layer, live -->
						<div class="specimen" data-x="Specimen" bind:this={specimen}>
							{#if current.id === 'motion'}
								<div class={['track', { still: sys?.reduced }]} aria-hidden="true">
									<span class="mover"></span>
								</div>
								<p class="muted">{sys?.reduced ? motionNote.reduced : motionNote.full}</p>
							{:else if current.id === 'sound'}
								<div class="row">
									<button class="pxbtn" data-sfx="none" onclick={() => sfx.play('tap')}>
										Play a click
									</button>
									<button class="pxbtn" onclick={() => sfx.toggle()}>
										{sfx.on ? 'Mute' : 'Unmute'}
									</button>
									<span class="pixel muted">or press M</span>
								</div>
							{:else if current.id === 'clear'}
								<div class="row">
									<button class="pxbtn" onclick={() => clear.toggle()}>
										{clear.on ? 'Turn Clear off' : 'Turn Clear on'}
									</button>
									<span class="pixel muted">or press X</span>
								</div>
							{:else if current.id === 'shape'}
								<ol class="shapes">
									{#each human.skills as k (k.name)}
										<li>
											<Pixels
												map={shape(k.shape, 10)}
												colors={{ x: `var(--c-${k.color})`, o: 'var(--c-ink)' }}
												size={6}
											/>
											<span class="pixel">{k.name}</span>
										</li>
									{/each}
								</ol>
							{:else if current.id === 'grotesk'}
								<ul class="types">
									{#each typeScale as t, i (t.token)}
										<li>
											<span class="pixel tok">{t.token}</span>
											<span class="sample {t.cls}" bind:this={samples[i]}>{t.text}</span>
											<Spec target={samples[i]} kind="font" />
										</li>
									{/each}
								</ul>
							{:else if current.id === 'mono'}
								<ul class="types">
									<li>
										<span class="pixel tok">pixel</span>
										<span class="sample pixel" bind:this={monoSample}>
											Specs, code and the game layer
										</span>
										<Spec target={monoSample} kind="font" />
									</li>
								</ul>
								<p class="pixel glyphs" aria-hidden="true">
									ABCDEFGHIJKLM NOPQRSTUVWXYZ 0123456789 → ← · × / : #
								</p>
							{:else if current.id === 'color'}
								<div class="pals">
									{#each palette.list as p, i (p.id)}
										<button
											class={['pal', { on: palette.index === i }]}
											onclick={() => palette.goto(i)}
											style:--bg={look(p, p.colors.bg)}
											style:--ink={look(p, p.colors.ink)}
										>
											<span class="pname">{p.name}</span>
											<span class="chips">
												{#each triad as k (k)}<span
														class="chip"
														style:background={look(p, p.colors[k])}
													></span>{/each}
											</span>
										</button>
									{/each}
								</div>
							{:else if current.id === 'contrast'}
								<table class="ratios">
									<thead class="pixel">
										<tr><th>Palette</th><th>Ink / bg</th><th>Muted / bg</th></tr>
									</thead>
									<tbody>
										{#each ratios as r (r.id)}
											<tr>
												<th scope="row">{r.name}</th>
												<td>
													{r.ink.toFixed(1)}:1 <span class="pixel grade">{grade(r.ink)}</span>
												</td>
												<td>
													{r.muted.toFixed(1)}:1 <span class="pixel grade">{grade(r.muted)}</span>
												</td>
											</tr>
										{/each}
									</tbody>
								</table>
							{:else if current.id === 'access' && a11y}
								<dl class="facts">
									<div>
										<dt class="pixel">smallest tap target</dt>
										<dd>{a11y.minW} × {a11y.minH}px</dd>
									</div>
									<div>
										<dt class="pixel">things you can press</dt>
										<dd>{a11y.targets}</dd>
									</div>
									<div>
										<dt class="pixel">headings</dt>
										<dd>{a11y.headings}</dd>
									</div>
									<div>
										<dt class="pixel">pictures with words</dt>
										<dd>{a11y.labelled} of {a11y.media}</dd>
									</div>
									<div>
										<dt class="pixel">language</dt>
										<dd>{a11y.lang}</dd>
									</div>
								</dl>
								<p class="pixel muted later">
									Inline links in running text are left out, as WCAG does.
								</p>
							{:else if current.id === 'weight'}
								{#if weighed}
									<div class="budget">
										<p class="pixel muted">First visit, weighed by the build</p>
										<div class="meter" role="img" aria-label="{weighed.kb} of {budget.kb} KB">
											<span
												class="fill"
												style:width="{Math.min(100, (weighed.kb / budget.kb) * 100)}%"
											></span>
										</div>
										<p class="pixel">
											<strong>{weighed.kb} KB</strong> of {budget.kb}
											<span class="muted">
												· {secondsOn(weighed.kb).toFixed(1)} s on {budget.connection.name}
											</span>
										</p>
									</div>
								{/if}
								{#if metrics}
									<dl class="facts">
										<div>
											<dt class="pixel">this visit</dt>
											<dd>{metrics.kb} KB</dd>
										</div>
										<div>
											<dt class="pixel">requests</dt>
											<dd>{metrics.requests}</dd>
										</div>
										<div>
											<dt class="pixel">fonts loaded</dt>
											<dd class="fonts">
												{metrics.fonts.join(', ') || 'none, the system had them'}
											</dd>
										</div>
									</dl>
									<p class="pixel muted later">
										3D scenes load only when you scroll to them, outside the limit.
										<button
											class="pxbtn"
											onclick={() => {
												measure();
												audit();
											}}
										>
											Measure again
										</button>
									</p>
								{/if}
							{:else if current.id === 'space'}
								<ul class="space">
									{#each spacing as u (u)}
										<li>
											<span class="pixel tok">{u}u</span>
											<span class="bar" style:width="{u * (sys?.unit ?? 8)}px"></span>
											<span class="pixel muted">{u * (sys?.unit ?? 8)}px</span>
										</li>
									{/each}
								</ul>
							{:else if current.id === 'grid' && sys}
								<div class="minigrid" style:--n={sys.cols} aria-hidden="true">
									{#each { length: sys.cols } as _, i (i)}<span></span>{/each}
								</div>
								<p class="pixel muted later">
									{sys.cols} columns, {sys.gap}px gutters, measured at your width
								</p>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	.anatomy {
		position: relative;
		padding-block: var(--section-pad);
	}
	.rowblk {
		margin-top: calc(var(--spacing) * 6);
		row-gap: calc(var(--spacing) * 6);
	}
	.sub2 {
		color: var(--c-muted);
		margin-bottom: calc(var(--spacing) * 2);
	}
	.pile {
		margin-top: calc(var(--spacing) * 5);
		row-gap: calc(var(--spacing) * 5);
		align-items: start;
	}
	/* from a tablet up the pile follows the head straight away: its opening line is there */
	@media (min-width: 44rem) {
		.pile {
			margin-top: 0;
		}
	}
	/* the pulled slab, read out: one card, no table */
	.card {
		border: 1px solid var(--c-ink);
		background: var(--c-surface);
		box-shadow: 4px 4px 0 var(--c-ink);
		padding: calc(var(--spacing) * 3);
		min-height: calc(var(--spacing) * 28);
		margin-bottom: calc(var(--spacing) * 5);
	}
	.kick {
		color: var(--c-muted);
	}
	.tname {
		margin-top: calc(var(--spacing) * 2);
		font-family: var(--font-outside-display);
		font-weight: 820;
		font-size: clamp(2.25rem, calc(var(--cw) * 4), 3.5rem);
		line-height: 1;
		letter-spacing: -0.045em;
	}
	.tver {
		margin-top: 8px;
		color: var(--c-redline);
		text-transform: none;
	}
	.twhy {
		margin-top: calc(var(--spacing) * 2);
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		max-width: 32ch;
	}
	.muted {
		color: var(--c-muted);
	}
	/* lists read from the source: paths in the inside voice, test titles in the outside one */
	.paths {
		list-style: none;
		display: grid;
		gap: 4px;
		text-transform: none;
	}
	.checks {
		list-style: none;
		display: grid;
		gap: 8px;
		font-size: 0.9375rem;
		line-height: 1.4;
	}
	.then {
		margin-top: calc(var(--spacing) * 3);
	}
	.cmd {
		display: block;
		padding: 8px 12px;
		border: 1px solid var(--c-ink);
		text-transform: none;
		overflow-wrap: anywhere;
	}
	.tw {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 8px 16px;
	}
	.tw li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.sw {
		width: 16px;
		height: 16px;
		border: 1px solid var(--c-ink);
	}
	/* the switch between the two piles */
	.kit {
		display: inline-flex;
		margin-bottom: calc(var(--spacing) * 3);
		border: 1px solid var(--c-ink);
		box-shadow: 2px 2px 0 var(--c-ink);
	}
	.kbtn {
		padding: 8px 16px;
		min-height: 40px;
		font-weight: 600;
		background: var(--c-bg);
		color: var(--c-ink);
	}
	.kbtn + .kbtn {
		border-left: 1px solid var(--c-ink);
	}
	.kbtn.on {
		background: var(--c-ink);
		color: var(--c-bg);
	}
	@media (hover: hover) {
		.kbtn:not(.on):hover {
			background: var(--c-surface);
		}
	}
	@media (hover: none) {
		.kbtn:not(.on):active {
			background: var(--c-surface);
		}
	}
	.specimen {
		min-height: calc(var(--spacing) * 20);
	}
	/*
	 * Beside the pile, the detail never goes below it (Carlos, 29 Dec 2026): the column is as
	 * tall as the pile's (size contained, so it adds nothing to the row, and stretched to
	 * it), the card keeps its height and the measured detail under it scrolls. Picking a
	 * layer never changes the section's height.
	 */
	@media (min-width: 44rem) {
		.detail {
			contain: size;
			align-self: stretch;
			display: flex;
			flex-direction: column;
		}
		.card {
			flex: none;
		}
		.specimen {
			flex: 1 1 0;
			min-height: 0;
			overflow-y: auto;
			scrollbar-width: thin;
			scrollbar-color: var(--c-ink) transparent;
		}
	}
	/* a phone: the switch runs margin to margin, each side half of it */
	@media (max-width: 43.98rem) {
		.kit {
			display: grid;
			grid-template-columns: 1fr 1fr;
		}
	}
	/* a phone keeps the pile and the card for the pulled layer, behind one row that opens
	   them, drawn like the manifesto's; the measured detail under them waits for a wider
	   screen */
	.fold {
		display: none;
	}
	@media (max-width: 43.98rem) {
		.specimen {
			display: none;
		}
		.fold {
			display: flex;
			align-items: center;
			gap: 16px;
			width: 100%;
			padding: 16px;
			text-align: left;
			color: var(--c-ink);
			border: 1px solid var(--c-ink);
			background: var(--c-bg);
			box-shadow: 4px 4px 0 var(--c-ink);
		}
		@media (hover: hover) {
			.fold:hover {
				background: var(--c-ink);
				color: var(--c-bg);
			}
		}
		@media (hover: none) {
			.fold:active {
				background: var(--c-ink);
				color: var(--c-bg);
			}
		}
		.fq {
			flex: 1;
			font-family: var(--font-outside-display);
			font-weight: 780;
			font-size: var(--text-sub);
			line-height: 1.15;
			letter-spacing: -0.03em;
		}
		.ftoggle :global(svg) {
			display: block;
		}
		.body {
			margin-top: calc(var(--spacing) * 4);
		}
		.body.shut {
			display: none;
		}
	}
	.minigrid {
		display: grid;
		grid-template-columns: repeat(var(--n), 1fr);
		gap: 4px;
		height: calc(var(--spacing) * 12);
	}
	.minigrid span {
		/* the same color as the real grid overlay (GridOverlay.svelte) */
		background: color-mix(in srgb, var(--c-redline) 22%, transparent);
		border-inline: 1px solid var(--c-redline);
	}
	.shapes {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: calc(var(--spacing) * 3);
	}
	.shapes li {
		display: grid;
		justify-items: center;
		gap: 8px;
	}
	.track {
		position: relative;
		height: 24px;
		margin-bottom: calc(var(--spacing) * 2);
		border-bottom: 2px solid var(--c-ink);
	}
	.mover {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 16px;
		height: 16px;
		background: var(--c-red);
		border: 1px solid var(--c-ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.track:not(.still) .mover {
			animation: walk 2.4s steps(12) infinite alternate;
		}
	}
	@keyframes walk {
		to {
			left: calc(100% - 16px);
		}
	}
	.types {
		list-style: none;
	}
	.types li {
		display: grid;
		grid-template-columns: 56px 1fr;
		column-gap: 16px;
		row-gap: 4px;
		align-items: baseline;
		padding: 12px 0;
	}
	.types :global(.spec) {
		grid-column: 2;
		white-space: normal;
		overflow-wrap: anywhere;
	}
	.tok {
		color: var(--c-muted);
	}
	.h2s {
		font-family: var(--font-outside-display);
		font-weight: 780;
		font-size: 3rem;
		line-height: 3rem;
		letter-spacing: -0.04em;
	}
	.space {
		list-style: none;
	}
	.space li {
		display: grid;
		grid-template-columns: 40px 1fr 48px;
		align-items: center;
		gap: 12px;
		padding: 8px 0;
	}
	.bar {
		height: 8px;
		background: var(--c-ink);
		max-width: 100%;
	}
	.pals {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(136px, 1fr));
		gap: calc(var(--spacing) * 2);
	}
	.pal {
		display: grid;
		gap: 8px;
		align-content: start;
		text-align: left;
		padding: 12px;
		background: var(--bg);
		color: var(--ink);
		border: 1px solid var(--c-ink);
	}
	.pal.on {
		box-shadow: 4px 4px 0 var(--c-ink);
		transform: translate(-2px, -2px);
	}
	.pname {
		font-weight: 760;
		font-size: 1.25rem;
		letter-spacing: -0.03em;
	}
	.chips {
		display: flex;
		gap: 4px;
	}
	.chip {
		width: 16px;
		height: 16px;
		border: 1px solid var(--ink);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.later {
		margin-top: calc(var(--spacing) * 2);
		text-transform: none;
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
	}
	.glyphs {
		margin-top: calc(var(--spacing) * 2);
		font-size: 22px;
		line-height: 32px;
		word-spacing: 8px;
	}
	.ratios {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	.ratios th,
	.ratios td {
		text-align: left;
		padding: 8px 12px 8px 0;
		font-weight: 400;
	}
	.ratios thead th {
		color: var(--c-muted);
		padding-bottom: 12px;
	}
	.ratios tbody th {
		font-weight: 700;
	}
	.grade {
		margin-left: 4px;
		color: var(--c-muted);
	}
	/* the weight limit: a pixel meter, one block per 8 px, full width = the limit */
	.budget {
		display: grid;
		gap: 8px;
		margin-bottom: calc(var(--spacing) * 3);
	}
	.meter {
		height: 16px;
		border: 1px solid var(--c-ink);
		padding: 2px;
	}
	.fill {
		display: block;
		height: 100%;
		background: repeating-linear-gradient(90deg, var(--c-ink) 0 6px, transparent 6px 8px);
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(144px, 1fr));
		gap: calc(var(--spacing) * 3);
	}
	.facts div {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.facts dt {
		color: var(--c-muted);
	}
	.facts dd {
		font-weight: 700;
		font-size: 1.5rem;
		line-height: 2rem;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}
	.facts .fonts {
		font-size: 1rem;
		line-height: 1.5rem;
		font-weight: 600;
		letter-spacing: -0.01em;
	}
	/* sized in --cw: it glides with the page while the chat opens or shuts (layout.css) */
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .tname {
			transition: font-size var(--side-ms) var(--side-ease);
		}
	}
</style>
