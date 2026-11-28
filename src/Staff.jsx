import { useEffect, useRef, useState } from 'react';
import { readLocalStaffObservation, validateStaffAction } from '../automation/privacy-filter.mjs';
import './staff.css';

const referral = {
  reference: 'R-2048',
  service: 'Cardiology',
  provider: 'Riverside Outpatients',
  reason: 'Specialist review',
  queue: 'Appointment slot issues',
};

const slots = [
  { id: 'DEC09-1040', date: 'Wed 9 December', time: '10:40', room: 'Clinic 2' },
];

const storageKey = 'neverlost.staff.booking.v1.' + referral.reference;
const workspaceNames = { gp: 'GP record', referral: 'Referral worklist', diary: 'Provider diary' };

function readAppointment(key) {
  const stored = localStorage.getItem(key);
  return stored ? JSON.parse(stored) : null;
}

function isMatchingBooking(draft, saved) {
  return Boolean(draft && saved && [
    'reference', 'service', 'provider', 'bookingId', 'slotId', 'date', 'time', 'room',
  ].every(field => typeof draft[field] === 'string' && draft[field].length > 0 && draft[field] === saved[field]));
}

function RecordFields({ entries }) {
  return (
    <dl className="staff-fields">
      {entries.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

export default function Staff({ onShare }) {
  const [workspace, setWorkspace] = useState('gp');
  const [accepted, setAccepted] = useState(false);
  const [slotId, setSlotId] = useState(null);
  const [expected, setExpected] = useState(null);
  const [opened, setOpened] = useState(null);
  const [verified, setVerified] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [patientUrl, setPatientUrl] = useState(null);
  const [message, setMessage] = useState('');
  const mainRef = useRef(null);
  const nextFocus = useRef(null);
  const challenge = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('proof');
  const canDownload = /^[a-f0-9]{24}$/.test(challenge ?? '');
  const bookingKey = canDownload ? storageKey + '.' + challenge : storageKey;
  const diaryState = !accepted ? 'no-active-booking' : patientUrl ? 'published' : verified ? 'verified' : opened ? 'read-back' : expected ? 'saved' : slotId ? 'slot-selected' : 'choose-slot';
  const screenState = workspace === 'gp' ? 'referral-deferred' : workspace === 'referral' ? (accepted ? 'accepted' : 'awaiting-acceptance') : diaryState;

  useEffect(() => {
    if (!nextFocus.current) return;
    mainRef.current?.querySelector(nextFocus.current)?.focus();
    nextFocus.current = null;
  }, [workspace, screenState]);

  function openWorkspace(next) {
    if (next === workspace) return;
    nextFocus.current = 'h1';
    setWorkspace(next);
    setMessage('');
  }

  function allows(action) {
    const capture = readLocalStaffObservation(document);
    if (validateStaffAction(action, capture).ok) return true;
    setMessage('This action is unavailable on the current screen.');
    return false;
  }

  function openReferral(action) {
    if (allows(action)) openWorkspace('referral');
  }

  function acceptReferral() {
    if (!allows(accepted ? 'open-diary' : 'accept-referral')) return;
    setAccepted(true);
    openWorkspace('diary');
  }

  function saveAppointment() {
    if (!accepted || expected || !allows('save-appointment')) return;
    const slot = slots.find(candidate => candidate.id === slotId);
    if (!slot) return;
    const draft = {
      reference: referral.reference,
      service: referral.service,
      provider: referral.provider,
      bookingId: 'BOOK-' + slot.id,
      slotId: slot.id,
      date: slot.date,
      time: slot.time,
      room: slot.room,
    };

    try {
      const saved = readAppointment(bookingKey);
      if (saved && !isMatchingBooking(draft, saved)) {
        setMessage('Another appointment is already saved for this referral.');
        return;
      }
      if (!saved) localStorage.setItem(bookingKey, JSON.stringify(draft));
      nextFocus.current = '[data-testid="staff-find-appointment"]';
      setExpected(draft);
      setMessage('Appointment saved. Find it in the provider diary to verify.');
    } catch {
      setMessage('The provider diary could not save this appointment.');
    }
  }

  function findAppointment() {
    if (!expected || !allows('find-appointment')) return;
    try {
      const saved = readAppointment(bookingKey);
      if (saved) nextFocus.current = '[data-testid="staff-verify-appointment"]';
      setOpened(saved);
      setMessage(saved ? 'Appointment found in the provider diary.' : 'No appointment found for ' + referral.reference + '.');
    } catch {
      setMessage('The provider diary could not be read.');
    }
  }

  function verifyAppointment() {
    if (!allows('verify-appointment')) return;
    if (!isMatchingBooking(expected, opened)) {
      setMessage('Verification paused. The diary does not match the saved booking request.');
      return;
    }
    nextFocus.current = '[data-testid="staff-publish-update"]';
    setVerified(true);
    setMessage('Verified: referral, provider, service, appointment time and booking reference match.');
  }

  async function publishPatientUpdate() {
    if (!verified || publishing || patientUrl || !allows('publish-update')) return;
    setPublishing(true);
    try {
      const response = await fetch('/api/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId: 'gp', state: 'booked', ref: referral.reference }),
      });
      if (!response.ok) throw new Error('Receipt request failed.');
      const { token } = await response.json();
      if (typeof token !== 'string' || !token) throw new Error('Receipt token missing.');
      nextFocus.current = '[data-testid="staff-open-patient"]';
      setPatientUrl('/patient/gp?receipt=' + encodeURIComponent(token));
      setMessage('Patient update ready.');
    } catch {
      setMessage('The appointment is verified. The patient update could not be published.');
    } finally {
      setPublishing(false);
    }
  }

  function downloadBookingReceipt() {
    if (!verified || !opened || !canDownload || !allows('download-receipt')) return;
    const receipt = { referral: opened.reference, state: 'booked', appointment: opened.time, challenge };
    const url = URL.createObjectURL(new Blob([JSON.stringify(receipt)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'neverlost-booking-' + challenge + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className={'staff staff-system-' + workspace}>
      <header className="staff-masthead">
        <strong>Clinical systems</strong>
        <nav aria-label="Staff workstations">
          {Object.entries(workspaceNames).map(([id, name]) => (
            <button key={id} type="button" aria-current={workspace === id ? 'page' : undefined} onClick={() => openWorkspace(id)}>
              {name}
            </button>
          ))}
        </nav>
        <a className="staff-presenter-link" href="/">Presenter</a>
      </header>

      <main ref={mainRef} className="staff-main" data-privacy-screen={workspace} data-privacy-state={screenState} data-privacy-case={referral.reference}>
        {workspace === 'gp' && (
          <>
            <div className="staff-system-bar">
              <strong>GP clinical record</strong>
              <span>NHS Primary Care</span>
            </div>
            <div className="staff-record-context">
              <h1 tabIndex={-1}>GP record</h1>
              <span>Referral reference <b>{referral.reference}</b></span>
            </div>
            <div className="staff-gp-layout">
              <nav className="staff-record-sections" aria-label="Record sections">
                <h2>Record sections</h2>
                <a href="#staff-gp-referral" aria-current="location">Referrals</a>
                <a href="#staff-referral-activity">Referral activity</a>
                <a href="#staff-booking-handover">Booking handover</a>
              </nav>
              <div className="staff-gp-content">
                <section className="staff-panel" aria-labelledby="staff-gp-referral">
                  <h2 className="staff-panel-title" id="staff-gp-referral">Outgoing referral</h2>
                  <div className="staff-panel-body">
                    <RecordFields entries={[
                      ['Reference', referral.reference],
                      ['Specialty', referral.service],
                      ['Reason for referral', referral.reason],
                      ['Referred to', referral.provider],
                      ['Responsible team', 'Provider bookings'],
                    ]} />
                  </div>
                </section>
                <aside className="staff-notice" aria-labelledby="staff-booking-handover">
                  <h2 id="staff-booking-handover">Booking passed to provider</h2>
                  <p>No appointment was available in e-Referral. The provider now owns the booking.</p>
                  <button type="button" className="staff-primary" data-testid="staff-open-referral" data-privacy-action="open-referral" onClick={() => openReferral('open-referral')}>Open referral</button>
                </aside>
                <section className="staff-panel staff-referral-activity" aria-labelledby="staff-referral-activity">
                  <h2 className="staff-panel-title" id="staff-referral-activity">Referral activity</h2>
                  <div className="staff-table-scroll">
                    <table>
                      <thead><tr><th scope="col">Entry</th><th scope="col">Recorded in</th><th scope="col">Outcome</th></tr></thead>
                      <tbody>
                        <tr><th scope="row">Referral sent</th><td>GP record</td><td>{referral.service}</td></tr>
                        <tr><th scope="row">Booking request</th><td>NHS e-Referral Service</td><td>Passed to provider</td></tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </div>
          </>
        )}

        {workspace === 'referral' && (
          <>
            <div className="staff-system-bar">
              <strong>NHS e-Referral Service</strong>
              <span>Provider worklists</span>
            </div>
            <p className="staff-worklist-path">Referrals <b aria-hidden="true">›</b> Provider worklists <b aria-hidden="true">›</b> {referral.queue}</p>
            <div className="staff-record-context">
              <h1 tabIndex={-1}>Referral worklist</h1>
              <span>Provider <b>{referral.provider}</b></span>
            </div>
            <section className="staff-panel staff-worklist" aria-labelledby="staff-worklist-heading">
              <h2 className="staff-panel-title" id="staff-worklist-heading">{referral.queue}</h2>
              <div className="staff-table-scroll">
                <table>
                  <thead><tr><th scope="col">Referral</th><th scope="col">Specialty</th><th scope="col">Provider</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
                  <tbody>
                    <tr>
                      <th scope="row">Referral {referral.reference}</th>
                      <td>{referral.service}</td>
                      <td>{referral.provider}</td>
                      <td><span className="staff-queue-status">{accepted ? 'Accepted for booking' : 'Awaiting provider booking'}</span></td>
                      <td><button className="staff-primary" type="button" data-testid="staff-accept-referral" data-privacy-action={accepted ? 'open-diary' : 'accept-referral'} onClick={acceptReferral}>{accepted ? 'Open provider diary' : 'Accept for booking'}</button></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="staff-result-count">Showing 1 referral</p>
            </section>
          </>
        )}

        {workspace === 'diary' && (
          <>
            <div className="staff-system-bar">
              <div><strong>{referral.provider}</strong><span>Outpatient scheduling</span></div>
              <span>NHS Outpatient Services</span>
            </div>
            <div className="staff-record-context">
              <h1 tabIndex={-1}>Provider diary</h1>
              <span>Referral reference <b>{referral.reference}</b></span>
            </div>
            {!accepted && (
              <section className="staff-panel staff-diary-empty">
                <h2 className="staff-panel-title">No active booking</h2>
                <div className="staff-panel-body">
                  <button type="button" className="staff-primary" data-privacy-action="open-worklist" onClick={() => openReferral('open-worklist')}>Open referral worklist</button>
                </div>
              </section>
            )}
            {accepted && (
              <div className="staff-diary-grid">
                <section className="staff-panel" aria-labelledby="staff-slots">
                  <h2 className="staff-panel-title" id="staff-slots">Cardiology appointments</h2>
                  <div className="staff-diary-date">
                    <span>Clinic date</span>
                    <strong>Wednesday 9 December</strong>
                  </div>
                  <fieldset className="staff-slots" disabled={Boolean(expected)}>
                    <legend>Choose a slot</legend>
                    <div className="staff-slot staff-slot-head" aria-hidden="true"><span></span><span>Time</span><span>Room</span><span>Status</span></div>
                    {slots.map(slot => (
                      <label key={slot.id} className="staff-slot" data-selected={slot.id === slotId || undefined}>
                        <input type="radio" name="provider-slot" value={slot.id} checked={slot.id === slotId} onChange={() => { if (allows('select-1040')) setSlotId(slot.id); }} data-testid="staff-slot-1040" data-privacy-action={expected ? undefined : 'select-1040'} />
                        <strong>{slot.time}</strong><span>{slot.room}</span><span className="staff-slot-status">{expected ? 'Booked' : 'Available'}</span>
                      </label>
                    ))}
                    <div className="staff-slot staff-unavailable"><span></span><strong>11:20</strong><span>Clinic 2</span><span>Unavailable</span></div>
                  </fieldset>
                  <div className="staff-panel-actions">
                    {!expected && <button type="button" className="staff-primary" data-testid="staff-save-appointment" data-privacy-action={slotId ? 'save-appointment' : undefined} disabled={!slotId} onClick={saveAppointment}>Save appointment</button>}
                    {expected && <p className="staff-booked">Booking saved · {expected.time}</p>}
                  </div>
                </section>
                <section className="staff-panel staff-readback" aria-labelledby="staff-read-back">
                  <h2 className="staff-panel-title" id="staff-read-back">Booking verification</h2>
                  <div className="staff-panel-body">
                    {!expected && <p>Save a booking to check it against the provider diary.</p>}
                    {expected && !opened && (
                      <>
                        <p>Search the diary for the saved appointment for {referral.reference}.</p>
                        <button type="button" className="staff-secondary" data-testid="staff-find-appointment" data-privacy-action="find-appointment" onClick={findAppointment}>Find appointment</button>
                      </>
                    )}
                    {opened && <RecordFields entries={[
                      ['Referral', opened.reference],
                      ['Appointment', opened.date + ' · ' + opened.time],
                      ['Service', opened.service],
                      ['Provider', opened.provider],
                      ['Room', opened.room],
                      ['Booking reference', opened.bookingId],
                    ]} />}
                    {opened && !verified && <button type="button" className="staff-primary" data-testid="staff-verify-appointment" data-privacy-action="verify-appointment" onClick={verifyAppointment}>Verify booking</button>}
                    {verified && <p className="staff-verified">Booking verified</p>}
                  </div>
                </section>
              </div>
            )}
            {verified && (
              <section className="staff-update" aria-labelledby="staff-patient-update">
                <div><h2 id="staff-patient-update">Patient update</h2><p>Send the verified appointment to the patient view.</p></div>
                <div className="staff-update-actions">
                  {patientUrl
                    ? <a className="staff-primary" data-testid="staff-open-patient" data-privacy-action="open-patient" href={patientUrl} onClick={event => { if (!allows('open-patient')) event.preventDefault(); }}>Open patient view</a>
                    : <button type="button" className="staff-primary" data-testid="staff-publish-update" data-privacy-action="publish-update" disabled={publishing} onClick={publishPatientUpdate}>{publishing ? 'Publishing…' : 'Publish patient update'}</button>}
                  {patientUrl && onShare && <button type="button" className="staff-secondary" onClick={() => onShare(patientUrl)}>Show patient QR</button>}
                  {patientUrl && <a className="staff-secondary" href={'/?receipt=' + encodeURIComponent(new URLSearchParams(patientUrl.split('?')[1]).get('receipt'))}>Generate patient view</a>}
                  {canDownload && <button type="button" className="staff-secondary" data-testid="staff-download-receipt" data-privacy-action="download-receipt" onClick={downloadBookingReceipt}>Download booking receipt</button>}
                </div>
              </section>
            )}
          </>
        )}

        {message && <p role="status" className="staff-status">{message}</p>}
      </main>
    </div>
  );
}
