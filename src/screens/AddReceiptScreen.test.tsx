import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AddReceiptScreen } from './AddReceiptScreen';

// The OCR is slow and needs a real browser: replace it with one we control.
let finishOcr: (text: string) => void = () => {};
vi.mock('../ocr/preprocess', () => ({
  prepareImage: async () => ({ ocrImage: new Blob(['x']), storedImage: new Blob(['y']) }),
}));
vi.mock('../ocr/tesseract', () => ({
  warmUpOcr: () => {},
  recognizeText: () =>
    new Promise<string>((resolve) => {
      finishOcr = resolve;
    }),
}));

beforeEach(() => {
  // jsdom can't make object URLs for the photo preview.
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function renderScreen() {
  render(
    <MemoryRouter>
      <AddReceiptScreen />
    </MemoryRouter>,
  );
}

async function pickPhoto(user: ReturnType<typeof userEvent.setup>) {
  const input = screen.getByLabelText(/Velg bilde/);
  await user.upload(input, new File(['img'], 'kvittering.jpg', { type: 'image/jpeg' }));
}

describe('AddReceiptScreen photo flow', () => {
  it('can cancel while reading, and ignores the result afterwards', async () => {
    const user = userEvent.setup();
    renderScreen();
    await pickPhoto(user);
    await user.click(await screen.findByRole('button', { name: 'Avbryt' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText('Ta bilde av kvitteringen')).toBeInTheDocument();

    finishOcr('ELKJØP\n15.08.2025\nMacBook Air 14 990,00');
    await new Promise((r) => setTimeout(r, 20));
    // Still on the choice screen: the old result did not take over.
    expect(screen.getByText('Ta bilde av kvitteringen')).toBeInTheDocument();
    expect(screen.queryByLabelText('Hva har du kjøpt?')).not.toBeInTheDocument();
  });

  it('shows the form after reading, with a way to pick another photo', async () => {
    const user = userEvent.setup();
    renderScreen();
    await pickPhoto(user);
    await screen.findByRole('button', { name: 'Avbryt' });
    await new Promise((r) => setTimeout(r, 20));
    finishOcr('ELKJØP\n15.08.2025\nMacBook Air 14 990,00');
    expect(await screen.findByDisplayValue('MacBook Air')).toBeInTheDocument();
    expect(screen.getByText('Se teksten appen leste')).toBeInTheDocument();
    expect(screen.getByLabelText('Teksten appen leste')).toHaveValue(
      'ELKJØP\n15.08.2025\nMacBook Air 14 990,00',
    );
    await user.click(screen.getByRole('button', { name: 'Feil bilde? Velg et annet' }));
    expect(screen.getByText('Ta bilde av kvitteringen')).toBeInTheDocument();
  });
});
