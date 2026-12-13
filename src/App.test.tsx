import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { db } from './db/db';
import { deleteAllData } from './db/backup';

beforeEach(async () => {
  await deleteAllData(db);
  window.location.hash = '';
});

async function passWelcome(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Kom i gang' }));
}

describe('App', () => {
  it('shows the welcome screen the first time, then the empty list', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText('Bare på telefonen din')).toBeInTheDocument();
    await passWelcome(user);
    expect(await screen.findByText('Ingen kvitteringer ennå')).toBeInTheDocument();
  });

  it('adds an item manually, shows its deadline, keeps it after reload and deletes it', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await passWelcome(user);
    await user.click(await screen.findByRole('link', { name: 'Legg til kvittering' }));
    await user.click(await screen.findByRole('button', { name: /Legg inn selv/ }));

    await user.type(await screen.findByLabelText('Butikk'), 'Elkjøp');
    const date = screen.getByLabelText('Kjøpsdato');
    await user.clear(date);
    await user.type(date, '2025-08-15');
    await user.type(screen.getByLabelText('Hva har du kjøpt?'), 'iPhone 15');
    await user.type(screen.getByLabelText('Pris (valgfritt)'), '11 990');

    // Category is suggested from the name and shown with the deadline.
    expect(screen.getByText('Mobiltelefon')).toBeInTheDocument();
    expect(screen.getByText(/5 år, til 15\.08\.2030/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Endre' }));
    expect(screen.getByLabelText('Type vare')).toHaveValue('mobile');
    expect(screen.getByLabelText('I brevet omtales varen som')).toHaveValue('den');

    await user.click(screen.getByRole('button', { name: 'Lagre' }));

    expect(await screen.findByRole('heading', { name: 'iPhone 15' })).toBeInTheDocument();
    expect(screen.getByText('15.08.2030')).toBeInTheDocument();
    expect(screen.getByText(/Hvorfor fem år/)).toBeInTheDocument();

    // "Close the browser": unmount and render again from the same database.
    unmount();
    window.location.hash = '#/';
    render(<App />);
    const card = await screen.findByRole('link', { name: /iPhone 15/ });
    expect(within(card).getByText(/år .* mnd|^\d år$/)).toBeInTheDocument();
    expect(screen.getByText('11 990 kr')).toBeInTheDocument();

    await user.click(card);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(await screen.findByRole('button', { name: 'Slett varen' }));
    expect(await screen.findByText('Ingen kvitteringer ennå')).toBeInTheDocument();
  });

  it('shows validation errors', async () => {
    const user = userEvent.setup();
    render(<App />);
    await passWelcome(user);
    await user.click(await screen.findByRole('link', { name: 'Legg til kvittering' }));
    await user.click(await screen.findByRole('button', { name: /Legg inn selv/ }));
    await user.click(await screen.findByRole('button', { name: 'Lagre' }));
    expect(screen.getByRole('alert')).toHaveTextContent('2 felt må rettes før vi kan lagre.');
    expect(screen.getByText('Skriv hvilken butikk du kjøpte varen hos.')).toBeInTheDocument();
    expect(screen.getByText('Skriv hva varen heter.')).toBeInTheDocument();
  });

  it('opens the optional details when one of them has an error', async () => {
    const user = userEvent.setup();
    render(<App />);
    await passWelcome(user);
    await user.click(await screen.findByRole('link', { name: 'Legg til kvittering' }));
    await user.click(await screen.findByRole('button', { name: /Legg inn selv/ }));
    await user.click(await screen.findByText('Flere detaljer (valgfritt)'));
    await user.type(screen.getByLabelText('Butikkens org.nr.'), '123');
    await user.click(screen.getByText('Flere detaljer (valgfritt)'));
    await user.click(screen.getByRole('button', { name: 'Lagre' }));
    expect(screen.getByText('Org.nr. har 9 siffer.')).toBeVisible();
  });

  it('offers photo or manual entry, and goes back to the choice', async () => {
    const user = userEvent.setup();
    render(<App />);
    await passWelcome(user);
    await user.click(await screen.findByRole('link', { name: 'Legg til kvittering' }));
    expect(await screen.findByText('Ta bilde av kvitteringen')).toBeInTheDocument();
    expect(screen.getByText('Velg bilde')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Legg inn selv/ }));
    expect(screen.getByLabelText('Hva har du kjøpt?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tilbake' }));
    expect(screen.getByText('Ta bilde av kvitteringen')).toBeInTheDocument();
  });
});
