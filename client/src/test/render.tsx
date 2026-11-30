import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { App, routes } from '../App';
import { createFakeApi } from './fakeApi';

export function renderApp(path = '/', api = createFakeApi()) {
  vi.stubGlobal('fetch', vi.fn(api.fetch));
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const user = userEvent.setup();
  const view = render(<App router={router} queryClient={queryClient} />);
  return { ...view, user, router, api };
}

/**
 * Run axe against the rendered document. jsdom has no layout or colour engine, so colour contrast is
 * checked separately (palette ratios are documented in styles.css and verified in a real browser).
 */
export async function expectNoAxeViolations(context: Element | Document = document) {
  const results = await axe.run(context, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  const summary = results.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`,
  );
  if (summary.length) throw new Error(`axe found ${summary.length} violation(s):\n${summary.join('\n')}`);
}
