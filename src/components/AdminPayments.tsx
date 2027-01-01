import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, QrCode, Save } from 'lucide-react';
import { listPaymentMethods, paymentSpeed, savePaymentMethod, type PaymentMethod } from '@/lib/site';

const CRYPTO_KINDS = ['btc', 'bitcoin', 'usdt', 'eth', 'usdc', 'sol', 'crypto'];

function WalletPreview({ value }: { value: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let active = true;
    setSrc('');
    if (!value.trim()) return;
    void QRCode.toDataURL(value.trim(), { margin: 1, width: 220 })
      .then((url) => { if (active) setSrc(url); })
      .catch(() => { if (active) setSrc(''); });
    return () => { active = false; };
  }, [value]);

  if (!value.trim()) return <p className="payment-warning">Add the wallet address to generate the QR code travellers scan at checkout.</p>;
  return (
    <div className="wallet-preview">
      {src ? <img src={src} alt="Wallet QR preview" /> : <span className="wallet-qr-busy">Building QR code…</span>}
      <small><QrCode size={14} /> This code is shown automatically when a traveller picks this method.</small>
    </div>
  );
}

export function AdminPayments() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [status, setStatus] = useState('');

  useEffect(() => {
    void listPaymentMethods().then(setMethods);
  }, []);

  const update = (id: string, patch: Partial<PaymentMethod>) =>
    setMethods((current) => current.map((method) => (method.id === id ? { ...method, ...patch } : method)));

  const persist = async (method: PaymentMethod) => {
    const error = await savePaymentMethod(method.id, {
      label: method.label,
      details: method.details,
      instructions: method.instructions,
      active: method.active,
      speed: method.speed,
      speed_rank: method.speed_rank,
    });
    setStatus(error ?? `${method.label} saved.`);
    window.setTimeout(() => setStatus(''), 3500);
  };

  return (
    <section className="panel full-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow coral"><span /> Checkout</span>
          <h2>Payment methods</h2>
          <p>Turn a method on to offer it at checkout, and set the account, wallet or handle travellers should pay.</p>
        </div>
      </div>
      {status && <div className="admin-save-note"><Check size={15} /> {status}</div>}
      <div className="payment-list">
        {methods.map((method) => (
          <div className={`payment-row ${method.active ? '' : 'is-off'}`} key={method.id}>
            <div className="payment-row-head">
              <label className="switch">
                <input
                  type="checkbox"
                  checked={method.active}
                  onChange={(event) => {
                    update(method.id, { active: event.target.checked });
                    void persist({ ...method, active: event.target.checked });
                  }}
                />
                <span />
              </label>
              <input
                className="payment-label"
                value={method.label}
                onChange={(event) => update(method.id, { label: event.target.value })}
              />
              <span className={`speed-chip ${paymentSpeed(method).tone}`}>{paymentSpeed(method).label}</span>
              <span className={method.active ? 'success-chip' : 'warning-chip'}>
                {method.active ? 'Available' : 'Hidden'}
              </span>
            </div>
            <label>
              Account, wallet address or handle
              <input
                value={method.details}
                onChange={(event) => update(method.id, { details: event.target.value })}
                placeholder={CRYPTO_KINDS.includes((method.kind ?? '').toLowerCase()) ? 'Paste the wallet address travellers should pay' : 'e.g. @flyero or the account number'}
              />
            </label>
            {CRYPTO_KINDS.includes((method.kind ?? '').toLowerCase()) && <WalletPreview value={method.details ?? ''} />}
            <label>
              Instructions shown to the traveller
              <input
                value={method.instructions ?? ''}
                onChange={(event) => update(method.id, { instructions: event.target.value })}
              />
            </label>
            <label>
              How fast it clears
              <select
                value={method.speed ?? paymentSpeed(method).label}
                onChange={(event) => {
                  const label = event.target.value;
                  const rank = label === 'Fastest' ? 1 : label === 'Fast' ? 3 : 9;
                  update(method.id, { speed: label, speed_rank: rank });
                  void persist({ ...method, speed: label, speed_rank: rank });
                }}
              >
                <option value="Fastest">Fastest</option>
                <option value="Fast">Fast</option>
                <option value="Up to 3 days">Up to 3 days</option>
              </select>
            </label>
            <button className="outline-button small-button" onClick={() => void persist(method)}>
              <Save size={14} /> Save
            </button>
          </div>
        ))}
        {methods.length === 0 && <p className="empty-small">No payment methods found.</p>}
      </div>
    </section>
  );
}
