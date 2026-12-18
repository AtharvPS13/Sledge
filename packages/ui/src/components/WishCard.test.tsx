import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { WishCard } from './WishCard';

describe('WishCard', () => {
  it('renders 2 likes and 1 avoid with recipient alias and passes axe', async () => {
    const { container } = render(
      <WishCard
        recipientAlias="Cedar Sparrow"
        wish={{
          surpriseMe: false,
          likes: ['Filter coffee beans', 'Hardcover short stories'],
          avoid: 'Scented candles',
        }}
      />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Gift wish card' })).toBeInTheDocument();
    expect(screen.getByText('Cedar Sparrow')).toBeInTheDocument();
    expect(screen.getByText('Filter coffee beans')).toBeInTheDocument();
    expect(screen.getByText('Hardcover short stories')).toBeInTheDocument();
    expect(screen.getByText('Scented candles')).toBeInTheDocument();
    expect(screen.getByText('2 likes · 1 avoid')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Surprise me mode cleanly without showing likes or avoid fields', async () => {
    const { container } = render(
      <WishCard
        wish={{
          surpriseMe: true,
          likes: ['Ignored when surpriseMe is true', 'Also ignored'],
          avoid: 'Ignored avoid',
        }}
      />,
    );

    expect(screen.getAllByText('Surprise me').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Ignored when surpriseMe is true')).not.toBeInTheDocument();
    expect(screen.queryByText('Ignored avoid')).not.toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('handles blank wish slots gracefully', () => {
    render(
      <WishCard
        wish={{
          surpriseMe: false,
          likes: ['Wool socks', ''],
          avoid: '   ',
        }}
      />,
    );

    expect(screen.getByText('Wool socks')).toBeInTheDocument();
    expect(screen.getByText('No second like added')).toBeInTheDocument();
    expect(screen.getByText('Nothing to avoid noted')).toBeInTheDocument();
  });
});
