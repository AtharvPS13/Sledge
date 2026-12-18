import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { ReadyList } from './ReadyList';

describe('ReadyList', () => {
  it('renders empty-roster state with 0 of 0 ready count', async () => {
    const { container } = render(<ReadyList entries={[]} hostMode="non-playing-host" />);

    expect(screen.getByText('0 of 0 ready')).toBeInTheDocument();
    expect(screen.getByText('No participants joined yet')).toBeInTheDocument();
    expect(
      screen.getByText('Non-playing host mode: your organiser seat is excluded from the draw roster.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders participant readiness rows and summary count without recipient or veto fields', async () => {
    const { container } = render(
      <ReadyList
        hostMode="playing-host"
        entries={[
          {
            memberId: 'm-1',
            displayAlias: 'Pine Lantern',
            role: 'playing-host',
            readyStatus: 'ready',
            statusVerb: 'Ready',
            statusText: 'Wish note sealed.',
          },
          {
            memberId: 'm-2',
            displayAlias: 'Cedar Sparrow',
            role: 'participant',
            readyStatus: 'pending',
            statusVerb: 'Pending',
            statusText: 'Sealing wish note before cutoff.',
          },
        ]}
      />,
    );

    expect(screen.getByText('1 of 2 ready')).toBeInTheDocument();
    expect(screen.getByText('Pine Lantern')).toBeInTheDocument();
    expect(screen.getByText('Playing host')).toBeInTheDocument();
    expect(screen.getByText('Cedar Sparrow')).toBeInTheDocument();
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
