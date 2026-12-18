import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { PairPicker } from './PairPicker';

describe('PairPicker', () => {
  it('displays explicit mutual-exclusion copy, filters out viewerMemberId, and emits toggled seat IDs', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(
      <PairPicker
        viewerMemberId="mem-self"
        seats={[
          { memberId: 'mem-self', displayAlias: 'Self Should Be Hidden' },
          { memberId: 'mem-2', displayAlias: 'Pine Lantern', role: 'playing-host' },
          {
            memberId: 'mem-3',
            displayAlias: 'Thiruvananthapuram-Venkateshwaran · Åsa Østergaard · श्रीनिवास',
          },
        ]}
        selectedMemberIds={['mem-self', 'mem-2']}
        onChange={onChange}
      />,
    );

    expect(
      screen.getByText('Neither of you will draw the other; we won’t show who asked.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Self Should Be Hidden')).not.toBeInTheDocument();
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    expect(screen.getByText('Playing host seat')).toBeInTheDocument();

    const longAliasCheckbox = screen.getByRole('checkbox', {
      name: /Thiruvananthapuram-Venkateshwaran/,
    });
    await user.click(longAliasCheckbox);
    expect(onChange).toHaveBeenCalledWith(['mem-2', 'mem-3']);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows empty state when no other eligible seats exist', async () => {
    const { container } = render(
      <PairPicker
        viewerMemberId="mem-self"
        seats={[{ memberId: 'mem-self', displayAlias: 'Self Only' }]}
        selectedMemberIds={[]}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText('No other room seats are available to exclude yet.')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
