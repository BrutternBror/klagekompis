import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { newItemDraft } from './draft';
import { ReceiptForm } from './ReceiptForm';

describe('ReceiptForm uncertain fields', () => {
  it('marks uncertain fields and clears the mark when the user edits them', async () => {
    const user = userEvent.setup();
    render(
      <ReceiptForm
        initialReceipt={{
          storeName: 'Elkiøp',
          purchaseDate: '2025-08-15',
          deliveryDate: '',
          orderNumber: '',
          storeOrgNumber: '',
        }}
        initialItems={[newItemDraft({ name: 'MacBook Air', price: '14990' })]}
        uncertain={new Set(['storeName', 'items.0.price'])}
        allowMultipleItems
        submitLabel="Lagre"
        onSubmit={async () => {}}
      />,
    );
    expect(screen.getAllByText('Sjekk at dette stemmer')).toHaveLength(2);
    expect(screen.getByText(/markert med gult/)).toBeInTheDocument();

    const store = screen.getByLabelText('Butikk');
    await user.clear(store);
    await user.type(store, 'Elkjøp');
    expect(screen.getAllByText('Sjekk at dette stemmer')).toHaveLength(1);

    await user.type(screen.getByLabelText('Pris (valgfritt)'), '0');
    expect(screen.queryByText('Sjekk at dette stemmer')).not.toBeInTheDocument();
    expect(screen.queryByText(/markert med gult/)).not.toBeInTheDocument();
  });
});

describe('ReceiptForm when something must be fixed', () => {
  it('says so next to the save button and moves to the field', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => {});
    render(
      <ReceiptForm
        initialReceipt={{
          storeName: 'Elkjøp',
          purchaseDate: '2099-01-01',
          deliveryDate: '',
          orderNumber: '',
          storeOrgNumber: '',
        }}
        initialItems={[newItemDraft({ name: 'MacBook Air', price: '' })]}
        allowMultipleItems={false}
        submitLabel="Lagre"
        onSubmit={onSubmit}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Lagre' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/Ett felt må rettes før vi kan lagre/)).toBeInTheDocument();
    expect(screen.getByText('Kjøpsdatoen kan ikke være i fremtiden.')).toBeInTheDocument();
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(screen.getByLabelText('Kjøpsdato')).toHaveFocus();
  });

  it('shows what kind of error happened if saving fails', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ReceiptForm
        initialReceipt={{
          storeName: 'Elkjøp',
          purchaseDate: '2025-01-01',
          deliveryDate: '',
          orderNumber: '',
          storeOrgNumber: '',
        }}
        initialItems={[newItemDraft({ name: 'MacBook Air', price: '' })]}
        allowMultipleItems={false}
        submitLabel="Lagre"
        onSubmit={async () => {
          throw new DOMException('full', 'QuotaExceededError');
        }}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Lagre' }));
    expect(await screen.findByText(/\(QuotaExceededError\)/)).toBeInTheDocument();
    spy.mockRestore();
  });
});
