import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { FulfilmentStepper } from './FulfilmentStepper';

describe('FulfilmentStepper', () => {
  it('renders 4 standard steps with explicit Done/Current/Upcoming labels and aria-current', async () => {
    const { container } = render(<FulfilmentStepper stage="bought" giftMode="bought" />);

    expect(screen.getByText('Standard gift path')).toBeInTheDocument();
    expect(screen.getByText('1. Reserved')).toBeInTheDocument();
    expect(screen.getByText('2. Bought')).toBeInTheDocument();
    expect(screen.getByText('3. Sent')).toBeInTheDocument();
    expect(screen.getByText('4. Received')).toBeInTheDocument();

    const currentItem = screen.getByText('2. Bought').closest('li');
    expect(currentItem).toHaveAttribute('aria-current', 'step');
    expect(currentItem).toHaveTextContent('Current');

    expect(screen.getByText('1. Reserved').closest('li')).toHaveTextContent('Done');
    expect(screen.getByText('3. Sent').closest('li')).toHaveTextContent('Upcoming');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('skips the Bought milestone on the handmade gift path', async () => {
    const { container } = render(<FulfilmentStepper stage="sent" giftMode="handmade" />);

    expect(screen.getByText('Handmade path (skips Bought)')).toBeInTheDocument();
    expect(screen.queryByText(/\. Bought/)).not.toBeInTheDocument();
    expect(screen.getByText('1. Reserved').closest('li')).toHaveTextContent('Done');
    expect(screen.getByText('2. Sent').closest('li')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('3. Received').closest('li')).toHaveTextContent('Upcoming');
    expect(await axe(container)).toHaveNoViolations();
  });
});
