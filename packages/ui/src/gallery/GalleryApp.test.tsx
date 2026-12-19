import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { GalleryApp } from './GalleryApp';

async function selectFixture(user: ReturnType<typeof userEvent.setup>, label: string) {
  const toggle = screen.getByRole('button', { name: /Switch fixture|Hide fixtures/ });
  if (toggle.getAttribute('aria-expanded') !== 'true') {
    await user.click(toggle);
  }
  await user.click(screen.getByRole('button', { name: label }));
}

describe('GalleryApp', () => {
  it('renders standalone contrast and keyboard showcase with collapsed switcher and zero axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Winter post office letter kit' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/12\.64:1 · AA pass/)).toBeInTheDocument();
    expect(screen.getByText(/1\.46:1 · Banned/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Switch fixture/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByRole('navigation', { name: 'Gallery views' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Preview field error' }));
    const nameInput = screen.getByLabelText(/Your room name/i);
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a display name your friends will recognise.')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly between U1 Letter kit and U2 entry fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U2 · New visitor');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Write a letter, draw a friend, keep the postmark',
      }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U2 · Returning active');
    expect(screen.getByRole('heading', { level: 1, name: 'My letters' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open room: Monsoon Book Club' }));
    expect(screen.getByText(/open-room \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U2 · Quota cooldown');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Wait before requesting another link' }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U1 · Letter kit');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Winter post office letter kit' }),
    ).toBeInTheDocument();
  });

  it('switches cleanly across U3 room setup and invite fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U3 · Unordered dates');
    expect(screen.getByRole('heading', { level: 1, name: 'Update room terms' })).toBeInTheDocument();
    expect(
      screen.getByText('Send-by deadline must be after the join-by cutoff.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U3 · Host ready playing');
    expect(screen.getByRole('heading', { level: 1, name: 'Monsoon Book Club' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run gift draw' }));
    expect(screen.getByText(/run-draw \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U3 · Invite ₹0 offer');
    expect(screen.getByRole('heading', { level: 1, name: 'Studio Chai Circle' })).toBeInTheDocument();
    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly across U4 wish and waiting fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U4 · Wish default');
    expect(screen.getByRole('heading', { level: 1, name: 'Monsoon Book Club' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByText(/save-wish-draft \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U4 · Wish roster changed');
    expect(
      screen.getByText('Room membership changed since your last confirmation.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U4 · Waiting 9 of 10');
    expect(screen.getAllByText('9 of 10 ready').length).toBeGreaterThanOrEqual(1);
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U4 · Waiting forced hold');
    expect(screen.getByText('Draw paused to protect assignment privacy.')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches across U5 reveal and receipt fixtures and wires open/hide focus transitions cleanly', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U5 · Letter sealed');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Somewhere, a friend wrote this for you.' }),
    ).toBeInTheDocument();
    expect(container.textContent).not.toContain('Frosty Cardamom');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Open privately' }));
    const revealedHeading = screen.getByRole('heading', {
      level: 2,
      name: 'You are giving to Frosty Cardamom',
    });
    expect(revealedHeading).toBeInTheDocument();
    expect(revealedHeading).toHaveFocus();
    expect(screen.getByText(/open-letter \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.getByRole('button', { name: 'Open privately' })).toHaveFocus();
    expect(container.textContent).not.toContain('Frosty Cardamom');

    await selectFixture(user, 'U5 · Stale v1');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Your earlier letter version is out of date' }),
    ).toBeInTheDocument();
    expect(container.textContent).not.toContain('Frosty Cardamom');
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U5 · Receipt mismatch');
    expect(screen.getByText(/The published commitment prefix does not match/i)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly across U6 purchase and exit/revision fixtures with zero axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U6 · Purchase pending lock');
    expect(
      screen.getAllByText('Pending lock — wait before buying').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Locking reservation…' })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U6 · Purchase reserved protected');
    expect(
      screen.getAllByText('Protected — locked against repair').length,
    ).toBeGreaterThanOrEqual(1);
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U6 · Revision sealed');
    expect(screen.getByText(/Reassigned — sealed:/)).toBeInTheDocument();
    expect(container.textContent).not.toContain('Frosty Cardamom');
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U6 · Protection hold');
    expect(screen.getByText(/Protection hold:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U6 · Exit withdrawn');
    expect(screen.getByText(/Withdrawn:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly across U7 festival theme fixtures and wires live filter + reset + private-room intent cleanly', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U7 · Themes browse all');
    expect(screen.getByRole('heading', { level: 1, name: 'Festival gift themes' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    await user.click(
      screen.getByRole('button', { name: 'Use style in a private room: Indie Makers & Small Press' }),
    );
    expect(screen.getByText(/use-theme-for-private-room \(indie\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U7 · Themes handmade');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 3, name: 'Handmade Post & Tea Craft' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U7 · Themes empty');
    expect(
      screen.getByRole('heading', { level: 2, name: 'No sample themes match these filters' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByRole('button', { name: 'All' })).toHaveFocus();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U7 · Themes error');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Could not load festival theme previews' }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly across U8 safety fixtures and wires report + deletion dialogs cleanly', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U8 · Deletion blocked');
    expect(screen.getByText(/Deletion blocked:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U8 · Deletion retry');
    expect(screen.getByText(/Could not delete account yet:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U8 · Report retry');
    expect(screen.getByText(/Report not sent:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U8 · Report submitted');
    expect(screen.getAllByText('SLG-••••-7K2P').length).toBeGreaterThanOrEqual(1);
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U8 · Help & privacy');
    expect(screen.getByRole('heading', { level: 2, name: 'Help & quick answers' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    // Interactive report dialog cancel + confirm
    await selectFixture(user, 'U8 · Safety account');
    const reportBtn = screen.getByRole('button', { name: 'Report an issue' });
    await user.click(reportBtn);
    expect(screen.getByRole('dialog', { name: 'Send a safety report' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(reportBtn).toHaveFocus();

    await user.click(reportBtn);
    await user.click(screen.getByRole('radio', { name: /Privacy concern/i }));
    await user.type(screen.getByLabelText(/Plain-text summary/i), 'Checking redacted case ref.');
    await user.click(screen.getByRole('button', { name: 'Send report' }));
    expect(screen.getAllByText('SLG-••••-7K2P').length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('button', { name: 'Done' }));

    // Interactive account deletion ConfirmDialog cancel + confirm
    const deleteBtn = screen.getByRole('button', { name: 'Delete account' });
    await user.click(deleteBtn);
    expect(screen.getByRole('dialog', { name: 'Delete your Sledge account?' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deleteBtn).toHaveFocus();

    await user.click(deleteBtn);
    await user.click(screen.getByRole('button', { name: 'Confirm delete account' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Account deleted' })).toBeInTheDocument();
    expect(screen.queryByText('Cedar Sparrow')).not.toBeInTheDocument();
    expect(screen.queryByText('sparrow@postbox.example')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly across U9 local prompt fixtures and wires consent, choice, hide, hidden-entry report, and case review flows', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U9 · Missing board');
    expect(screen.getByRole('heading', { level: 1, name: 'Winter Postcard Pilot' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Prompt board unavailable' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('checkbox', { name: /Opt in to preset room prompts/i }));
    expect(screen.getByRole('heading', { level: 2, name: 'No preset answers yet' })).toBeInTheDocument();
    expect(screen.getByText(/promptConsent \(accepted\)/)).toBeInTheDocument();

    await selectFixture(user, 'U9 · Active board');
    await user.click(screen.getByRole('button', { name: 'Hide answer from CedarOwl' }));
    expect(screen.getByText(/hidePrompt \(1101\)/)).toBeInTheDocument();

    const hiddenReportBtn = screen.getByRole('button', {
      name: 'Report hidden answer 11111111-1111-4111-8111-111111111103',
    });
    await user.click(hiddenReportBtn);
    expect(screen.getByRole('dialog', { name: 'Report preset prompt answer' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(hiddenReportBtn).toHaveFocus();

    await user.click(hiddenReportBtn);
    await user.click(screen.getByRole('radio', { name: 'Harassment' }));
    await user.click(screen.getByRole('button', { name: 'Send private report' }));
    expect(screen.getByText('SLG-••••-9P4M')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(hiddenReportBtn).toHaveFocus();

    await selectFixture(user, 'U9 · Forbidden role');
    expect(screen.getByText(/Review restricted:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U9 · Missing reason');
    expect(screen.getByText(/Reason required:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U9 · Refresh conflict');
    expect(screen.getByText(/Refresh needed:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
