import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Amount, Body, DateLine, Display, Greeting, Heading, Secondary } from './Typography';

describe('Typography', () => {
  it('renders Display, Heading, Body, Secondary, and Georgia-italic Greeting', () => {
    const { container } = render(
      <article>
        <Display>Winter post office</Display>
        <Heading>Room details</Heading>
        <Greeting>Dear friend,</Greeting>
        <Body measure>Body copy in 64ch measure.</Body>
        <Secondary>Secondary helper line</Secondary>
      </article>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Winter post office' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Room details' })).toBeInTheDocument();
    expect(screen.getByText('Dear friend,')).toHaveClass('font-greeting', 'italic');
    expect(screen.getByText('Body copy in 64ch measure.')).toHaveClass('max-w-[64ch]');
    expect(screen.getByText('Secondary helper line')).toHaveClass('text-sm');
    expect(container.querySelectorAll('.font-greeting')).toHaveLength(1);
  });

  it('formats tabular INR Amount including ₹0 and suffix', () => {
    render(
      <div>
        <Amount amountInr={700} suffix="incl. shipping" />
        <Amount amountInr={0} />
      </div>,
    );

    expect(screen.getByText('₹700 incl. shipping')).toHaveClass('tabular-nums');
    expect(screen.getByText('₹0')).toHaveClass('tabular-nums');
  });

  it('formats tabular IST DateLine and guards invalid dates', () => {
    render(
      <div>
        <DateLine value="2026-12-22T12:30:00Z" includeTime prefix="Send by" />
        <DateLine value="not-a-date" />
      </div>,
    );

    const timeEl = screen.getByText(/Send by .*22 Dec 2026.*IST/i);
    expect(timeEl.tagName).toBe('TIME');
    expect(timeEl).toHaveClass('tabular-nums');
    expect(screen.getByText('Invalid date')).toBeInTheDocument();
  });

  it('passes axe accessibility checks', async () => {
    const { container } = render(
      <main>
        <Display>Heading</Display>
        <Greeting>Warm wishes</Greeting>
        <Body>
          Budget <Amount amountInr={700} /> due <DateLine value="2026-12-22T12:30:00Z" />.
        </Body>
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
