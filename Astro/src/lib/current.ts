const normalize = (path: string) => path.replace(/\/index$/, '').replace(/\/+$/, '') || '/';

/**
 * The template marks links to the page being viewed with `aria-current="page"` and the
 * `w--current` class (styled in bungea.css). Links with a #fragment are never marked.
 */
export function isCurrent(href: string, pathname: string): boolean {
  if (!href.startsWith('/') || href.includes('#')) return false;
  return normalize(href) === normalize(pathname);
}

/** Attributes for a link: adds the current-page markers when it points at this page. */
export function linkAttrs(href: string, pathname: string, className: string) {
  const current = isCurrent(href, pathname);
  return {
    href,
    'aria-current': current ? ('page' as const) : undefined,
    class: current ? `${className} w--current` : className,
  };
}
