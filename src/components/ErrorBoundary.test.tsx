import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from './ErrorBoundary';

function Boom(): never {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  it('shows a Norwegian error page instead of a blank screen', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Noe gikk galt')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Last inn på nytt' })).toBeInTheDocument();
    spy.mockRestore();
  });
});
