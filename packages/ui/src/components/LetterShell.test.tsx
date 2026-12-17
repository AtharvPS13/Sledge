import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Button } from './Button';
import { LetterShell } from './LetterShell';

describe('LetterShell', () => {
  it('renders skip link to #main-content, 2:1 desktop aside, and sticky action bar', async () => {
    const { container } = render(
      <LetterShell
        headerActions={<Button variant="ghost">My letters</Button>}
        aside={<div>Schedule summary</div>}
        stickyAction={<Button>Open privately</Button>}
      >
        <h1>Room letter</h1>
        <p>Main content</p>
      </LetterShell>,
    );

    const skipLink = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('complementary', { name: 'Room terms and schedule' })).toHaveTextContent(
      'Schedule summary',
    );
    expect(screen.getByRole('button', { name: 'Open privately' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
