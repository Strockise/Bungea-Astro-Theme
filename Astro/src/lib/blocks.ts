/**
 * Renders Strapi "Blocks" rich text to the same HTML the template's rich-text elements use
 * (paragraphs, headings, quotes, lists and full-width figures with a caption).
 */
export interface BlockText {
  type: 'text';
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
}
export interface BlockLink {
  type: 'link';
  url: string;
  children: BlockText[];
}
export type BlockInline = BlockText | BlockLink;
export type BlockNode =
  | { type: 'paragraph'; children: BlockInline[] }
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: BlockInline[] }
  | { type: 'quote'; children: BlockInline[] }
  | { type: 'code'; children: BlockInline[] }
  | { type: 'list'; format: 'ordered' | 'unordered'; children: BlockNode[] }
  | { type: 'list-item'; children: BlockInline[] }
  | {
      type: 'image';
      image: { url: string; alternativeText?: string | null; caption?: string | null; width?: number | null; height?: number | null };
      children?: BlockInline[];
    };

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(node: BlockInline): string {
  if (node.type === 'link') {
    const external = /^https?:\/\//.test(node.url);
    return `<a href="${escapeHtml(node.url)}"${external ? ' target="_blank" rel="noopener"' : ''}>${node.children.map(inline).join('')}</a>`;
  }
  let html = escapeHtml(node.text).replace(/\n/g, '<br>');
  if (node.code) html = `<code>${html}</code>`;
  if (node.bold) html = `<strong>${html}</strong>`;
  if (node.italic) html = `<em>${html}</em>`;
  if (node.underline) html = `<u>${html}</u>`;
  if (node.strikethrough) html = `<s>${html}</s>`;
  return html;
}

function block(node: BlockNode): string {
  switch (node.type) {
    case 'paragraph':
      return `<p>${node.children.map(inline).join('')}</p>`;
    case 'heading':
      return `<h${node.level}>${node.children.map(inline).join('')}</h${node.level}>`;
    case 'quote':
      return `<blockquote>${node.children.map(inline).join('')}</blockquote>`;
    case 'code':
      return `<pre><code>${node.children.map(inline).join('')}</code></pre>`;
    case 'list': {
      const tag = node.format === 'ordered' ? 'ol' : 'ul';
      return `<${tag}>${node.children.map(block).join('')}</${tag}>`;
    }
    case 'list-item':
      return `<li>${node.children.map(inline).join('')}</li>`;
    case 'image': {
      const { url, alternativeText, caption } = node.image;
      const figcaption = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : '';
      return `<figure class="w-richtext-align-fullwidth w-richtext-figure-type-image"><div><img src="${escapeHtml(url)}" alt="${escapeHtml(alternativeText ?? '')}" loading="lazy"></div>${figcaption}</figure>`;
    }
    default:
      return '';
  }
}

export function renderBlocks(nodes: BlockNode[] | null | undefined): string {
  return (nodes ?? []).map(block).join('');
}
