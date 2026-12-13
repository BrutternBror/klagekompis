import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { deleteAllData } from '../../db/backup';
import { markComplaintSent } from '../../db/complaints';
import { db } from '../../db/db';
import { addReceipt, updateSettings } from '../../db/repo';

const monthsAgo = (n: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
};

async function phoneWithComplaint() {
  const receiptId = await addReceipt(
    {
      storeName: 'Elkjøp',
      storeOrgNumber: null,
      purchaseDate: monthsAgo(6),
      deliveryDate: null,
      orderNumber: 'A-1001',
      total: null,
    },
    [{ name: 'iPhone 15', category: 'mobile', pronoun: 'den', price: 9990 }],
  );
  const purchaseId = (await db.purchases.where('receiptId').equals(receiptId).first())!.id!;
  const complaintId = await markComplaintSent({
    purchaseId,
    problem: 'battery',
    remedy: 'replacement',
    letterText: 'Hei',
  });
  return { purchaseId, complaintId };
}

beforeEach(async () => {
  await deleteAllData(db);
  await updateSettings({ welcomeSeen: true, name: 'Kari Nordmann' });
});

describe('Store reply flow', () => {
  it('reads a pasted reply, asks the user to confirm, and shows the assessment', async () => {
    const user = userEvent.setup();
    const { purchaseId, complaintId } = await phoneWithComplaint();
    window.location.hash = `#/vare/${purchaseId}`;
    render(<App />);

    await user.click(await screen.findByRole('link', { name: 'Fått svar fra butikken?' }));
    await user.type(
      await screen.findByLabelText('Lim inn svaret'),
      'Hei, verkstedet fant fuktskade. Dette dekkes ikke.',
    );
    await user.click(screen.getByRole('button', { name: 'Les svaret' }));

    expect(await screen.findByRole('heading', { name: 'Stemmer dette?' })).toBeInTheDocument();
    expect(screen.getByText('Fuktskade eller skade du har gjort')).toBeInTheDocument();
    expect(screen.getByText('fuktskade').tagName).toBe('MARK');
    await user.click(screen.getByRole('button', { name: 'Ja, det stemmer' }));

    expect(
      await screen.findByRole('heading', { name: 'Butikken har ikke rett' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Butikken må bevise skaden')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /lovdata\.no/ }).length).toBeGreaterThan(0);
    const letter = screen.getByLabelText(/Svaret/) as HTMLTextAreaElement;
    expect(letter.value).toContain('Hei Elkjøp,');
    expect(letter.value).toMatch(/Kari Nordmann$/);
    expect(screen.getByText(/ikke advokater/)).toBeInTheDocument();

    const reply = await db.storeReplies.where('complaintId').equals(complaintId).first();
    expect(reply).toMatchObject({
      reasonCodes: ['moisture_or_user_damage'],
      verdict: 'sterk',
      confirmedByUser: true,
    });
    expect((await db.complaints.get(complaintId))!.status).toBe('store_replied');
  });

  it('lets the user choose the reason when none is found, and asks about the fee', async () => {
    const user = userEvent.setup();
    const { purchaseId } = await phoneWithComplaint();
    window.location.hash = `#/vare/${purchaseId}/svar`;
    render(<App />);

    await user.type(
      await screen.findByLabelText('Lim inn svaret'),
      'Vi kan dessverre ikke hjelpe.',
    );
    await user.click(screen.getByRole('button', { name: 'Les svaret' }));
    expect(await screen.findByRole('heading', { name: 'Hva sier Elkjøp?' })).toBeInTheDocument();
    await user.click(screen.getByLabelText('Ingen feil funnet – gebyr'));
    await user.click(screen.getByRole('button', { name: 'Se vurderingen' }));

    expect(
      await screen.findByRole('heading', { name: 'Sa butikken fra om gebyret først?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ja, de sa fra' }));

    expect(
      await screen.findByRole('heading', { name: 'Butikken har trolig rett' }),
    ).toBeInTheDocument();
    // No counter-letter when the store is probably right, and no escalation.
    expect(screen.queryByLabelText(/Svaret/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Send saken videre' })).not.toBeInTheDocument();
  });

  it('helps send the case to Forbrukertilsynet', async () => {
    const user = userEvent.setup();
    const { purchaseId, complaintId } = await phoneWithComplaint();
    window.location.hash = `#/vare/${purchaseId}/svar`;
    render(<App />);

    await user.type(
      await screen.findByLabelText('Lim inn svaret'),
      'Du må kontakte produsenten direkte.',
    );
    await user.click(screen.getByRole('button', { name: 'Les svaret' }));
    await user.click(await screen.findByRole('button', { name: 'Ja, det stemmer' }));
    await user.click(await screen.findByRole('link', { name: 'Send saken videre' }));

    expect(
      await screen.findByRole('heading', { name: 'Send saken til Forbrukertilsynet' }),
    ).toBeInTheDocument();
    const text = screen.getByLabelText(/Teksten/) as HTMLTextAreaElement;
    expect(text.value).toContain('ber om mekling');
    await user.click(screen.getByRole('button', { name: 'Jeg har sendt saken' }));
    expect(await screen.findByText('Sendt til Forbrukertilsynet')).toBeInTheDocument();
    expect((await db.complaints.get(complaintId))!.status).toBe('escalated');
  });
});
