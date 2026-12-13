import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { BackLink } from '../../components/BackLink';
import { LetterTextarea } from '../../components/LetterTextarea';
import { LetterActions } from '../../components/LetterActions';
import { useLatestComplaint, usePurchase, useSettings } from '../../db/hooks';
import { reminderLetter } from '../../rules/templates';
import { fillUserDetails } from '../../rules/templates/fill';

/** "Purring": a reminder when the store has not answered in 14 days. */
export function ReminderScreen() {
  const { id } = useParams();
  const purchaseId = Number(id);
  const view = usePurchase(purchaseId);
  const complaint = useLatestComplaint(purchaseId);
  const settings = useSettings();
  const [edited, setEdited] = useState<string | null>(null);
  if (view === undefined || complaint === undefined || settings === undefined) {
    return <main className="screen" />;
  }
  if (!view || !complaint) {
    return (
      <main className="screen">
        <BackLink to={`/vare/${purchaseId}`} label="Tilbake" />
        <h2>Fant ingen klage</h2>
      </main>
    );
  }
  const { purchase, receipt, deadline } = view;
  const letter = reminderLetter({
    productName: purchase.name,
    storeName: receipt.storeName,
    purchaseDate: receipt.purchaseDate,
    orderNumber: receipt.orderNumber,
    pronoun: purchase.pronoun,
    remedy: complaint.remedy,
    userName: settings.name,
    deadline,
    complaintSentAt: complaint.sentAt,
  });
  const body = edited ?? fillUserDetails(letter.body, { name: settings.name });

  return (
    <main className="screen">
      <BackLink to={`/vare/${purchaseId}`} label="Tilbake" />
      <h2>Påminnelse til butikken</h2>
      <p className="muted">Send dette som svar på e-posten med klagen din.</p>
      <div className="field">
        <label htmlFor="r-letter">Brevet (du kan endre teksten)</label>
        <LetterTextarea id="r-letter" value={body} onChange={setEdited} />
      </div>
      <LetterActions subject={letter.subject} body={body} />
    </main>
  );
}
