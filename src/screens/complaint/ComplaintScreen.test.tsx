import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { deleteAllData } from '../../db/backup';
import { db } from '../../db/db';
import { addReceipt, updateSettings } from '../../db/repo';

async function addItem(
  name: string,
  category: 'mobile' | 'shoes',
  pronoun: 'den' | 'de',
  purchaseDate: string,
  orderNumber: string | null = 'A-1001',
) {
  const receiptId = await addReceipt(
    {
      storeName: 'Elkjøp',
      storeOrgNumber: null,
      purchaseDate,
      deliveryDate: null,
      orderNumber,
      total: null,
    },
    [{ name, category, pronoun, price: 1000 }],
  );
  const p = await db.purchases.where('receiptId').equals(receiptId).first();
  return p!.id!;
}

const recent = () => {
  const d = new Date();
  d.setMonth(d.getMonth() - 6);
  return d.toISOString().slice(0, 10);
};

beforeEach(async () => {
  await deleteAllData(db);
  await updateSettings({ welcomeSeen: true });
});

describe('Complaint flow', () => {
  it('builds a letter, and saves the complaint when sent', async () => {
    const user = userEvent.setup();
    const id = await addItem('iPhone 15', 'mobile', 'den', recent());
    window.location.hash = `#/vare/${id}`;
    render(<App />);

    await user.click(await screen.findByRole('link', { name: 'Noe er galt – klag' }));
    expect(await screen.findByRole('heading', { name: 'Hva er feil?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Batteriet holder ikke' }));
    await user.click(await screen.findByRole('button', { name: /Ny vare/ }));

    const letter = (await screen.findByLabelText(/Brevet/)) as HTMLTextAreaElement;
    expect(letter.value).toContain('Hei Elkjøp,');
    expect(letter.value).toContain('(ordrenr. A-1001)');
    expect(letter.value).toContain('batteriet holder langt kortere enn det skal');
    expect(letter.value).toContain('å få en ny vare');
    // Name is still missing.
    expect(screen.getByText(/Fyll inn før du sender/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Navnet ditt'), 'Kari Nordmann');
    expect(letter.value).toMatch(/Kari Nordmann$/);
    expect(screen.queryByText(/Fyll inn før du sender/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Åpne i e-post' }).getAttribute('href')).toMatch(
      /^mailto:\?subject=Reklamasjon%20p%C3%A5%20iPhone%2015&body=Hei%20Elkj%C3%B8p/,
    );

    await user.click(screen.getByRole('button', { name: 'Jeg har sendt klagen' }));
    expect(await screen.findByRole('heading', { name: 'Klagen er sendt' })).toBeInTheDocument();

    const complaint = await db.complaints.where('purchaseId').equals(id).first();
    expect(complaint).toMatchObject({ status: 'sent', problem: 'battery', remedy: 'replacement' });
    expect(complaint?.letterText).toContain('Kari Nordmann');
    expect((await db.settings.get('app'))?.name).toBe('Kari Nordmann');
    expect((await db.purchases.get(id))?.status).toBe('complaint_open');

    await user.click(screen.getByRole('link', { name: 'Tilbake til varen' }));
    expect(await screen.findByRole('heading', { name: /^Klage sendt/ })).toBeInTheDocument();
    expect(screen.getByText('Venter på svar')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Noe er galt – klag' })).not.toBeInTheDocument();
  });

  it('only offers problems that fit the item, and uses "De" for shoes', async () => {
    const user = userEvent.setup();
    const id = await addItem('Løpesko', 'shoes', 'de', recent(), null);
    window.location.hash = `#/vare/${id}/klag`;
    render(<App />);
    await screen.findByRole('heading', { name: 'Hva er feil?' });
    expect(screen.queryByRole('button', { name: /Batteri/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Annet' }));
    await user.click(await screen.findByRole('button', { name: /Reparasjon/ }));
    await user.type(await screen.findByLabelText('Hva er feil?'), 'Hælen har løsnet');
    const letter = screen.getByLabelText(/Brevet/) as HTMLTextAreaElement;
    expect(letter.value).toContain('De har en feil: hælen har løsnet.');
    expect(letter.value).not.toContain('ORDRENUMMER');
  });

  it('says honestly when the deadline has passed, and offers no letter', async () => {
    const id = await addItem('Løpesko', 'shoes', 'de', '2020-01-10');
    window.location.hash = `#/vare/${id}/klag`;
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'Fristen for å klage er ute' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Brevet/)).not.toBeInTheDocument();
  });
});
