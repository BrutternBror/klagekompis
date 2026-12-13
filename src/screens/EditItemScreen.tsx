import { useNavigate, useParams } from 'react-router-dom';
import { BackLink } from '../components/BackLink';
import { usePurchase } from '../db/hooks';
import { updateReceiptAndPurchase } from '../db/repo';
import { newItemDraft } from './receipt/draft';
import { ReceiptForm } from './receipt/ReceiptForm';
import { rememberCorrections } from '../learning/corrections';

export function EditItemScreen() {
  const { id } = useParams();
  const view = usePurchase(Number(id));
  const navigate = useNavigate();

  if (view === undefined) return <main className="screen" />;
  if (view === null) {
    return (
      <main className="screen">
        <BackLink to="/" label="Kvitteringer" />
        <h2>Fant ikke varen</h2>
      </main>
    );
  }

  const { purchase, receipt } = view;
  return (
    <main className="screen">
      <BackLink to={`/vare/${purchase.id}`} label="Avbryt" />
      <h2>Rediger</h2>
      <p className="small muted">
        Endrer du butikk eller datoer, gjelder det alle varene på samme kvittering.
      </p>
      <ReceiptForm
        initialReceipt={{
          storeName: receipt.storeName,
          purchaseDate: receipt.purchaseDate,
          deliveryDate: receipt.deliveryDate ?? '',
          orderNumber: receipt.orderNumber ?? '',
          storeOrgNumber: receipt.storeOrgNumber ?? '',
        }}
        initialItems={[
          newItemDraft({
            id: purchase.id,
            name: purchase.name,
            price: purchase.price != null ? String(purchase.price).replace('.', ',') : '',
            category: purchase.category,
            categoryTouched: true,
            pronoun: purchase.pronoun,
            pronounTouched: true,
          }),
        ]}
        allowMultipleItems={false}
        submitLabel="Lagre endringer"
        onSubmit={async (r, items) => {
          const item = items[0];
          if (!item) return;
          // The total belongs to the whole receipt; keep the stored one when editing one item.
          await updateReceiptAndPurchase(
            receipt.id,
            { ...r, total: receipt.total },
            {
              ...item,
              id: purchase.id,
            },
          );
          await rememberCorrections({ items: [item] }).catch((err: unknown) => console.error(err));
          navigate(`/vare/${purchase.id}`, { replace: true });
        }}
      />
    </main>
  );
}
