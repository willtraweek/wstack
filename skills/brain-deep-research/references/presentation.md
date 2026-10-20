# Reading copies for substantial reports

The source brain page remains canonical. When a polished reading copy is useful or requested, prefer self-contained HTML because it preserves Willipedia/Wikiwand design better than the current PDF path. Render PDF only when the output is visually acceptable after inspection; otherwise deliver Markdown + HTML and state that PDF is deferred.

Render the HTML with a Willipedia/Wikiwand-style reading-room aesthetic grounded in these project references:

- `~/brain/projects/willtraweek-Willipedia/willtraweek-willtraweek_gbrain-wiki-design-20260420-203735.md`
- `~/brain/projects/willtraweek-Willipedia/designs/design-system-20260421-005800/fonts/specimen.html`
- `~/brain/concepts/flexoki.md`

Design direction:

- **Mood:** warm paper, bistre/near-black ink, subtle rules, restrained oxblood accents.
- **Body typography:** start with Source Serif 4, Fraunces, EB Garamond, Iowan Old Style, or Charter. Use available fonts for this artifact; ask only if establishing a lasting house font is part of the task.
- **Display typography:** prefer Fraunces or Source Serif 4 Display-style headings for a carved, editorial feel.
- **Mono typography:** use an available licensed Berkeley Mono font for code blocks, command transcripts, data snippets, and citation/debug blocks. When installed, faces include: `BerkeleyMono-Regular.otf`, `BerkeleyMono-Bold.otf`, `BerkeleyMono-Oblique.otf`, `BerkeleyMono-Bold-Oblique.otf`.
- **HTML layout:** responsive article shell, readable max-width, warm paper background, restrained section furniture, sticky/side table of contents only if it helps, and no ornamental whitespace.
- **PDF layout if rendered:** prefer dense-but-readable report layout over ornamental whitespace: roughly 0.55–0.70in margins on Letter, no cover by default, no standalone TOC by default, line-height around 1.42–1.55, running headers/page numbers only if they do not consume too much space.
- **Citations:** use compact citation keys inline (`[S01]` / superscript-style markers) and put full source strings in the registry/endnotes. Never render long raw URLs in every paragraph.
- **TOC:** include only where it improves reading. In HTML, a tasteful sidebar/sticky reader aid is welcome; in PDF, avoid a standalone whitespace page unless Sir explicitly wants a formal document.

If the current `brain-pdf` renderer cannot support the desired style, deliver the Markdown + HTML and report the PDF limitation clearly rather than silently shipping an ugly or whitespace-heavy PDF.


These style references are optional local context, not install dependencies. If absent,
use the stated direction and available serif/monospace fallbacks. Use the host
preview/render capabilities for inspection; do not install another browser or
publish a reading copy as a side effect. Keep the cited Markdown unchanged.
