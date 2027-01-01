import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Check, FileText, Image as ImageIcon, RotateCcw, Send, ShieldOff, Trash2, UserCheck } from 'lucide-react';
import type { Booking } from '@/App';
import { openBoardingPassDoc, openBoardingPassPdf, openETicket, openETicketPdf } from '@/components/TravelDocuments';
import { ActionMenu } from '@/components/ActionMenu';
import { AdminSearch } from '@/components/AdminSearch';
import {
  listTravellers,
  listVerificationRequests,
  removeTraveller,
  reviewVerification,
  setTravellerStatus,
  setMileageCredits,
  setTravellerVerified,
  type Traveller,
  sendBookingEmail,
  type VerificationRequest,
} from '@/lib/site';

export function AdminTravellers({ bookings = [] }: { bookings?: Booking[] }) {
  const [people, setPeople] = useState<Traveller[]>([]);
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const [busyId, setBusyId] = useState('');
  const [mileageDraft, setMileageDraft] = useState<Record<string, string>>({});

  const load = async () => {
    const [list, pending] = await Promise.all([listTravellers(), listVerificationRequests()]);
    setPeople(list);
    setRequests(pending.filter((request) => request.status === 'pending'));
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return people;
    return people.filter((person) =>
      `${person.full_name ?? ''} ${person.email ?? ''} ${person.phone ?? ''}`.toLowerCase().includes(needle),
    );
  }, [people, query]);

  const act = async (id: string, run: () => Promise<string | null>, message: string) => {
    setBusyId(id);
    const error = await run();
    setBusyId('');
    setNote(error ?? message);
    await load();
    window.setTimeout(() => setNote(''), 4000);
  };

  return (
    <>
      <section className="panel full-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow coral"><span /> Registration details</span>
            <h2>Travellers</h2>
            <p>Review every registered account. Verify, suspend or archive an account, and see what they booked.</p>
          </div>
          <AdminSearch value={query} onChange={setQuery} placeholder="Search name, email or phone" title="Search travellers" />
        </div>
        {note && <div className="admin-save-note"><Check size={15} /> {note}</div>}
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Traveller</th><th>Joined</th><th>Trips</th><th>Mileage</th><th>Status</th><th>Verification</th><th /></tr>
            </thead>
            <tbody>
              {filtered.map((person) => (
                <tr key={person.id}>
                  <td>
                    <strong>{person.full_name || 'Unnamed traveller'}</strong>
                    <small>{person.email ?? 'No email'}{person.phone ? ` · ${person.phone}` : ''}</small>
                  </td>
                  <td>{person.created_at ? new Date(person.created_at).toLocaleDateString() : '—'}</td>
                  <td>
                    {(() => {
                      const mine = bookings.filter((booking) => booking.passenger_email?.toLowerCase() === (person.email ?? '').toLowerCase());
                      const latest = mine[0];
                      if (!latest) return <small>No trips yet</small>;
                      return (
                        <div className="traveller-trips">
                          <small>{mine.length} booking{mine.length > 1 ? 's' : ''} · {latest.booking_reference}</small>
                          <ActionMenu
                            label="Documents"
                            icon={<FileText size={14} />}
                            align="start"
                            items={[
                              { label: 'E-ticket PDF', icon: <FileText size={14} />, onSelect: () => void openETicketPdf(latest) },
                              { label: 'E-ticket image', icon: <ImageIcon size={14} />, onSelect: () => void openETicket(latest) },
                              { label: 'Boarding pass PDF', icon: <FileText size={14} />, onSelect: () => void openBoardingPassPdf(latest) },
                              { label: 'Boarding pass image', icon: <ImageIcon size={14} />, onSelect: () => void openBoardingPassDoc(latest) },
                              {
                                label: 'Email the ticket',
                                icon: <Send size={14} />,
                                onSelect: () => void act(
                                  person.id,
                                  () => sendBookingEmail({
                                    email: latest.passenger_email,
                                    name: latest.passenger_name,
                                    reference: latest.booking_reference,
                                    origin: latest.flights?.origin_city,
                                    destination: latest.flights?.destination_city,
                                    travelDate: latest.travel_date,
                                    seat: latest.seat_number ?? undefined,
                                    total: `$${Number(latest.total_amount).toLocaleString('en-US')}`,
                                  }),
                                  `Ticket ${latest.booking_reference} sent to ${latest.passenger_email}.`,
                                ),
                              },
                            ]}
                          />
                        </div>
                      );
                    })()}
                  </td>
                  <td>
                    <div className="mileage-editor">
                      <input
                        type="number"
                        min={0}
                        step={500}
                        aria-label={`Mileage credit for ${person.full_name || person.email || 'traveller'}`}
                        value={mileageDraft[person.id] ?? String(person.mileage_credits ?? 0)}
                        onChange={(event) => setMileageDraft((current) => ({ ...current, [person.id]: event.target.value }))}
                      />
                      <button
                        disabled={busyId === person.id || mileageDraft[person.id] === undefined}
                        onClick={() => void act(
                          person.id,
                          async () => {
                            const error = await setMileageCredits(person.id, Number(mileageDraft[person.id] ?? 0));
                            if (!error) setMileageDraft((current) => { const next = { ...current }; delete next[person.id]; return next; });
                            return error;
                          },
                          'Mileage credit updated.',
                        )}
                      >
                        Save
                      </button>
                    </div>
                  </td>
                  <td>
                    <span className={person.status === 'active' ? 'success-chip' : 'warning-chip'}>{person.status}</span>
                  </td>
                  <td>
                    <span className={person.verification_status === 'verified' ? 'success-chip' : 'warning-chip'}>
                      {person.verification_status}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button
                        title={person.verification_status === 'verified' ? 'Remove verification' : 'Verify account'}
                        disabled={busyId === person.id}
                        onClick={() => void act(person.id, () => setTravellerVerified(person.id, person.verification_status !== 'verified'), person.verification_status === 'verified' ? 'Verification removed.' : 'Account verified.')}
                      >
                        <UserCheck size={15} />
                      </button>
                      <button
                        title={person.status === 'suspended' ? 'Reactivate account' : 'Suspend account'}
                        disabled={busyId === person.id}
                        onClick={() => void act(person.id, () => setTravellerStatus(person.id, person.status === 'suspended' ? 'active' : 'suspended', 'Suspended by an administrator'), person.status === 'suspended' ? 'Account reactivated.' : 'Account suspended.')}
                      >
                        {person.status === 'suspended' ? <RotateCcw size={15} /> : <ShieldOff size={15} />}
                      </button>
                      <button
                        title="Archive account"
                        disabled={busyId === person.id}
                        onClick={() => void act(person.id, () => removeTraveller(person.id), 'Account archived.')}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7}><small>No traveller accounts yet.</small></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel full-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow coral"><span /> Document checks</span>
            <h2>Verification requests</h2>
            <p>Approve a traveller's documents to mark the account verified.</p>
          </div>
        </div>
        {requests.length === 0 ? (
          <p className="empty-small">No verification requests waiting.</p>
        ) : (
          <div className="verify-list">
            {requests.map((request) => (
              <div className="verify-row" key={request.id}>
                <div>
                  <strong>{request.profiles?.full_name || request.profiles?.email || 'Traveller'}</strong>
                  <small>{request.document_type} · {request.document_ref || 'No reference'} · {new Date(request.created_at).toLocaleDateString()}</small>
                  {request.note && <small>{request.note}</small>}
                </div>
                <div className="table-actions">
                  <button onClick={() => void act(request.id, () => reviewVerification(request, true), 'Traveller verified.')}>
                    <BadgeCheck size={15} /> Approve
                  </button>
                  <button onClick={() => void act(request.id, () => reviewVerification(request, false), 'Request rejected.')}>
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
