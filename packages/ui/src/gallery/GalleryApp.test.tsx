import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { GalleryApp } from './GalleryApp';

describe('GalleryApp', () => {
  it('renders standalone contrast and keyboard showcase without axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Winter post office letter kit' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/12\.64:1 · AA pass/)).toBeInTheDocument();
    expect(screen.getByText(/1\.46:1 · Banned/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Preview field error' }));
    const nameInput = screen.getByLabelText(/Your room name/i);
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a display name your friends will recognise.')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });
});
