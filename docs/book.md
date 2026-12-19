# Book

*Procedural Worlds: from a hash to a universe, in real time* is the textbook written alongside the library. Each chapter states a problem, derives the mathematics the code actually uses, states the contract of each function, says how it is verified, and ends with exercises and their solutions.

<p><a href="/book/procedural-worlds.pdf">Download the PDF</a> (built from <code>main</code> on every push).</p>

## Status

A pilot: one chapter, written to test the form before the others.

| Chapter | Layer | State |
|---|---|---|
| 1. Lattice noise: hashing, value, gradient and simplex noise, and how they are verified | Signal | Draft; its references checked against their sources |

The other chapters follow the [roadmap](/roadmap), one per layer, written as each layer is built. References marked *recalled* in the bibliography are checked against their source before a chapter leaves draft.

## Licence

The text of the book is © 2026 Marco Vanadia, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Code listings keep the library's MIT licence.

## Sources

The book is LaTeX, in [`latex/book/src/`](https://github.com/meta-agentic/meta-procedural/tree/main/latex/book/src), one file per chapter, on the textbook style of the meta-latex-template. `npm run book` builds it locally with a TeX Live installation; CI builds it in the TeX Live image and publishes the PDF with the site.
