import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createFakeApi } from './fakeApi';
import { expectNoAxeViolations, renderApp } from './render';

const squad = () =>
  createFakeApi({
    athletes: ['Maya Okafor', 'Diego Ruiz'],
    exercises: [
      { description: 'Track intervals', activity: 'run', durationMinutes: 52, date: '2026-11-28' },
      { description: 'Squat day', activity: 'lift', durationMinutes: 60, date: '2026-11-27' },
    ],
  });

describe('training log', () => {
  it('shows the scoreboard and sessions newest first, with no axe violations', async () => {
    const api = squad();
    api.exercises[1]!.athlete = api.athletes[1]!.id;
    renderApp('/', api);

    const sessions = await screen.findAllByRole('article');
    expect(sessions.map((s) => within(s).getByRole('heading').textContent)).toEqual(['Track intervals', 'Squat day']);
    expect(within(sessions[0]!).getByText('Maya Okafor')).toBeInTheDocument();
    expect(within(sessions[1]!).getByText('1 h')).toBeInTheDocument();

    const board = screen.getByRole('region', { name: /scoreboard/i });
    expect(within(board).getAllByText('112')).toHaveLength(2); // minutes: last 7 days + all time

    await expectNoAxeViolations();
  });

  it('filters by athlete through the URL', async () => {
    const api = squad();
    api.exercises[1]!.athlete = api.athletes[1]!.id;
    const { user, router } = renderApp('/', api);
    await screen.findAllByRole('article');

    await user.selectOptions(screen.getByLabelText('Athlete'), 'Diego Ruiz');
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    expect(router.state.location.search).toBe(`?athlete=${api.athletes[1]!.id}`);
    expect(screen.getByRole('heading', { name: /scoreboard · diego ruiz/i })).toBeInTheDocument();
  });

  it('guides a brand-new user to add an athlete first', async () => {
    renderApp('/');
    expect(await screen.findByText('The track is empty.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'adding an athlete to the roster' })).toHaveAttribute('href', '/athletes');
    await expectNoAxeViolations();
  });

  it('deletes a session only after confirming in a modal dialog', async () => {
    const { user, api } = renderApp('/', squad());
    const [first] = await screen.findAllByRole('article');

    await user.click(within(first!).getByRole('button', { name: /delete/i }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this session?' });
    expect(dialog).toHaveTextContent('Track intervals');
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await expectNoAxeViolations();

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.exercises).toHaveLength(2);

    await user.click(within(first!).getByRole('button', { name: /delete/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete session' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    expect(api.exercises.map((e) => e.description)).toEqual(['Squat day']);
    await waitFor(() => expect(screen.getByTestId('announcer')).toHaveTextContent('Session deleted.'));
  });

  it('shows an error with a retry when the API is down', async () => {
    const api = squad();
    api.fail('GET', '/exercises', 503, { error: 'The database is unavailable. Please try again shortly.' });
    renderApp('/', api);
    const alert = await screen.findByText(/couldn’t load sessions/i);
    expect(alert.closest('[role="alert"]')).toHaveTextContent('database is unavailable');
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBeGreaterThan(0);
  });
});

describe('logging a session', () => {
  it('blocks an empty submit with labelled, linked error messages', async () => {
    const { user, api } = renderApp('/sessions/new', squad());
    await user.click(await screen.findByRole('button', { name: 'Log session' }));

    const athlete = screen.getByRole('combobox', { name: 'Athlete' });
    expect(athlete).toHaveAttribute('aria-invalid', 'true');
    expect(athlete).toHaveAccessibleDescription('Choose an athlete.');
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveAccessibleDescription(
      /Up to 140 characters\. Describe the session\./,
    );
    expect(screen.getByRole('spinbutton', { name: 'Duration' })).toHaveAttribute('aria-invalid', 'true');
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(0);
    await expectNoAxeViolations();
  });

  it('uses plain-language range messages from the field, not the browser default', async () => {
    const { user } = renderApp('/sessions/new', squad());
    const duration = await screen.findByRole('spinbutton', { name: 'Duration' });
    await user.type(duration, '0');
    await user.click(screen.getByRole('button', { name: 'Log session' }));
    expect(duration).toHaveAccessibleDescription('Minutes, 1 to 1,440. Duration must be at least 1 minute.');
  });

  it('starts fields as aria-invalid="false" so nothing is announced as invalid on arrival', async () => {
    renderApp('/sessions/new', squad());
    const description = await screen.findByRole('textbox', { name: 'Description' });
    expect(description).toHaveAttribute('aria-invalid', 'false');
    expect(description).toHaveAccessibleDescription(/Up to 140 characters\.$/);
  });

  it('saves a valid session and returns to the log with a confirmation', async () => {
    const { user, api, router } = renderApp('/sessions/new', squad());
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Athlete' }), 'Diego Ruiz');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Activity' }), 'Swim');
    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Endurance set, 2,400 m');
    await user.type(screen.getByRole('spinbutton', { name: 'Duration' }), '45');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-11-29' } });
    await user.click(screen.getByRole('button', { name: 'Log session' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByText('Session logged. Nice work!')).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === 'POST')?.body).toEqual({
      athlete: api.athletes[1]!.id,
      activity: 'swim',
      description: 'Endurance set, 2,400 m',
      durationMinutes: 45,
      date: '2026-11-29',
    });
    const first = (await screen.findAllByRole('article'))[0]!;
    expect(first).toHaveTextContent('Endurance set, 2,400 m');
  });

  it('shows server-side field errors next to the field and focuses it', async () => {
    const api = squad();
    api.fail('POST', '/exercises', 400, {
      error: 'Some fields need attention.',
      fields: { date: 'Date can’t be in the future.' },
    });
    const { user } = renderApp('/sessions/new', api);
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Athlete' }), 'Maya Okafor');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Activity' }), 'Run');
    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Tempo');
    await user.type(screen.getByRole('spinbutton', { name: 'Duration' }), '30');
    await user.click(screen.getByRole('button', { name: 'Log session' }));

    const date = screen.getByLabelText('Date');
    await waitFor(() => expect(date).toHaveAttribute('aria-invalid', 'true'));
    expect(date).toHaveAccessibleDescription('Date can’t be in the future.');
    await waitFor(() => expect(date).toHaveFocus());
  });

  it('edits an existing session', async () => {
    const api = squad();
    const target = api.exercises[0]!;
    const { user, router } = renderApp(`/sessions/${target.id}/edit`, api);

    const duration = await screen.findByRole('spinbutton', { name: 'Duration' });
    expect(duration).toHaveValue(52);
    await user.clear(duration);
    await user.type(duration, '65');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(target.durationMinutes).toBe(65);
    expect(await screen.findByText('Session updated.')).toBeInTheDocument();
  });

  it('reports a missing session instead of an empty form', async () => {
    renderApp('/sessions/00000000000000000000beef/edit', squad());
    expect(await screen.findByRole('alert')).toHaveTextContent('Exercise not found.');
  });
});

describe('athletes', () => {
  it('adds an athlete and announces it', async () => {
    const { user } = renderApp('/athletes', squad());
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Sam Lindqvist');
    await user.click(screen.getByRole('button', { name: 'Add to roster' }));

    const table = await screen.findByRole('table');
    await waitFor(() => expect(within(table).getByRole('rowheader', { name: 'Sam Lindqvist' })).toBeInTheDocument());
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('');
    await waitFor(() => expect(screen.getByTestId('announcer')).toHaveTextContent('Sam Lindqvist added to the roster.'));
    await expectNoAxeViolations();
  });

  it('shows the duplicate-name error from the server on the field', async () => {
    const { user } = renderApp('/athletes', squad());
    const name = await screen.findByRole('textbox', { name: 'Name' });
    await user.type(name, 'maya okafor');
    await user.click(screen.getByRole('button', { name: 'Add to roster' }));
    await waitFor(() => expect(name).toHaveAccessibleDescription(/That name is already on the roster\./));
    expect(name).toHaveAttribute('aria-invalid', 'true');
  });

  it('removes an athlete after confirmation, warning about their sessions', async () => {
    const { user, api } = renderApp('/athletes', squad());
    await user.click(await screen.findByRole('button', { name: 'Remove Maya Okafor' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove Maya Okafor?' });
    expect(dialog).toHaveTextContent('This also deletes their 2 logged sessions.');
    await user.click(within(dialog).getByRole('button', { name: 'Remove athlete' }));
    await waitFor(() => expect(screen.queryByRole('rowheader', { name: 'Maya Okafor' })).not.toBeInTheDocument());
    expect(api.exercises).toHaveLength(0);
  });
});

describe('navigation and landmarks', () => {
  it('starts with a skip link to the main landmark', async () => {
    const { user } = renderApp('/');
    await user.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it('marks the current page in the nav and moves focus to the new heading', async () => {
    const { user } = renderApp('/', squad());
    await screen.findAllByRole('article');
    await user.click(screen.getByRole('link', { name: 'Athletes' }));
    const heading = await screen.findByRole('heading', { level: 1, name: 'Athletes' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByRole('link', { name: 'Athletes' })).toHaveAttribute('aria-current', 'page');
    await act(async () => {});
    expect(document.title).toBe('Athletes · Splits');
  });

  it('renders a friendly 404', async () => {
    renderApp('/nope');
    expect(await screen.findByRole('heading', { level: 1, name: 'Off course' })).toBeInTheDocument();
    await expectNoAxeViolations();
  });
});
