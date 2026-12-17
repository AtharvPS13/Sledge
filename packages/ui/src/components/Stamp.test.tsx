import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Stamp } from './Stamp';

describe('Stamp', () => {
  it('renders an accessible postmark image with office and date', async () => {
    const { container } = render(<Stamp dateLabel="22 DEC" officeLabel="SLEDGE POST" />);
    const stamp = screen.getByRole('img', { name: 'SLEDGE POST postmark, 22 DEC' });
    expect(stamp).toHaveAttribute('width', '104');
    expect(stamp).toHaveAttribute('height', '104');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('hides decorative stamps from assistive tech', async () => {
    const { container } = render(<Stamp dateLabel="SEALED" variant="wax-seal" decorative />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(await axe(container)).toHaveNoViolations();
  });
});
