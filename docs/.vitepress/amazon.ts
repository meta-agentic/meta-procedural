/**
 * Amazon Associates links. A page writes either a plain product link
 * (https://www.amazon.com/dp/<ISBN-10>) or the full link SiteStripe gives
 * (with linkCode and linkId, which Amazon uses for per-link statistics).
 * This markdown-it plugin sets the tracking ID, keeping every other
 * parameter, and marks the link as sponsored, so the ID lives in one place.
 * A page with such a link must carry the Associates disclosure.
 */
import type { MarkdownRenderer } from 'vitepress';

export const AMAZON_TRACKING_ID = 'meta-agentic-ai-20';

const AMAZON = /^https:\/\/www\.amazon\.com\//;

export function amazonAssociates(md: MarkdownRenderer, tag: string = AMAZON_TRACKING_ID): void {
  md.core.ruler.push('amazon_associates', (state) => {
    for (const block of state.tokens) {
      for (const token of block.children ?? []) {
        if (token.type !== 'link_open') continue;
        const href = token.attrGet('href');
        if (!href || !AMAZON.test(href)) continue;
        const url = new URL(href);
        url.searchParams.set('tag', tag);
        token.attrSet('href', url.toString());
        token.meta = { ...token.meta, sponsored: true };
      }
    }
  });
  // VitePress sets rel on external links when it renders them; add
  // "sponsored" after it, as search engines ask of affiliate links.
  const render = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx]!;
    const html = render(tokens, idx, options, env, self);
    if (!token.meta?.sponsored) return html;
    return html.replace(/ rel="([^"]*)"/, (_m, rel: string) => ` rel="sponsored ${rel}"`).replace(/^<a(?![^>]* rel=)/, '<a rel="sponsored"');
  };
}
