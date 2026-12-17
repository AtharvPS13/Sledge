import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Notice } from './Notice';

describe('Notice', () => {
  it('uses polite status role for info and protected notices with icon + verb + text', async () => {
    const { container } = render(
      <div>
        <Notice tone="info" verb="Ready">
          Your draft stays local.
        </Notice>
        <Notice tone="protected" verb="Protected">
          Purchase reservation locked.
        </Notice>
      </div>,
    );

    const statuses = screen.getAllByRole('status');
    expect(statuses).toHaveLength(2);
    expect(statuses[0]).toHaveAttribute('aria-live', 'polite');
    expect(statuses[1]).toHaveAttribute('aria-live', 'polite');
    expect(statuses[0].querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('uses assertive alert role for warning and hold notices', async () => {
    const { container } = render(
      <div>
        <Notice tone="warning" verb="Check">
          Room terms changed.
        </Notice>
        <Notice tone="hold" verb="Hold">
          Exchange paused until conflict resolves.
        </Notice>
      </div>,
    );

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toHaveAttribute('aria-live', 'assertive');
    expect(alerts[1]).toHaveAttribute('aria-live', 'assertive');
    expect(await axe(container)).toHaveNoViolations();
  });
});
