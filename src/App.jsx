import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Staff from './Staff.jsx';
import Patient from './Patient.jsx';

const cases = {
  ae: { title: 'Waiting in A&E', description: 'Queue estimate and what to do while waiting.' },
  ward: { title: 'Preparing for surgery', description: 'Ward status with spoken updates and large text.' },
  gp: { title: 'GP referral', description: 'Track the referral, appointment and owner.' },
};
const preferences = { ae: 'brief', ward: 'read-aloud', gp: 'steps' };

function viewLink(caseId, params = {}) {
  const url = new URL('/patient/' + caseId, window.location.origin);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.href;
}

async function post(route, body) {
  const res = await fetch(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(typeof data.error === 'string' ? data.error : 'The request could not be completed.');
  }
  return res;
}

function Header() {
  return <header className="service-bar">
    <a className="service-name" href="/">NeverLost</a>
    <nav aria-label="Service pages"><a href="/staff">Staff workstation</a><a href="/">Patient views</a></nav>
  </header>;
}

function QRPanel({ item, onClose }) {
  const [src, setSrc] = useState('');
  const [failure, setFailure] = useState(false);

  useEffect(() => {
    let active = true;
    setSrc('');
    setFailure(false);
    QRCode.toDataURL(item.url, { errorCorrectionLevel: 'M', width: 320, margin: 3 })
      .then(value => { if (active) setSrc(value); })
      .catch(() => { if (active) setFailure(true); });
    return () => { active = false; };
  }, [item.url]);

  return <section className="share-panel" aria-labelledby="share-title" aria-live="polite">
    <div className="share-heading"><h2 id="share-title">{item.title}</h2><button type="button" className="secondary" onClick={onClose}>Close</button></div>
    {src && <img className="qr-image" src={src} alt={'QR code for ' + item.title} width="320" height="320" />}
    <p>{failure ? 'Use the link to open the patient view.' : 'Scan with a phone camera.'}</p>
    <a href={item.url}>Open patient view</a>
  </section>;
}

function Home() {
  const [selected, setSelected] = useState('ae');
  const [code, setCode] = useState('');
  const [item, setItem] = useState(null);
  const [generated, setGenerated] = useState({});
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const sharedReceipt = new URLSearchParams(window.location.search).get('receipt') || '';

  function openQR(caseId, token = generated[caseId]) {
    setItem({ title: cases[caseId].title, url: viewLink(caseId, { view: token, receipt: !token && caseId === 'gp' ? sharedReceipt : '' }) });
  }

  async function generate(event) {
    event.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const res = await post('/api/generate', { caseId: selected, code, preference: preferences[selected], ...(selected === 'gp' && sharedReceipt ? { receipt: sharedReceipt } : {}) });
      const { token } = await res.json();
      if (typeof token !== 'string' || !token) throw new Error('The generated view could not be shared.');
      setGenerated(previous => ({ ...previous, [selected]: token }));
      openQR(selected, token);
    } catch (error) {
      setError(error.message);
    } finally {
      setGenerating(false);
    }
  }

  return <main className="live-shell">
    <div className="home-heading"><h1>Patient care updates</h1><a className="primary" href="/staff">Open staff workstation</a></div>
    <div className="home-grid">
      <div>
        <div className="case-list">
          {Object.entries(cases).map(([caseId, config]) => <section className="case-choice" key={caseId}>
            <div><h2>{config.title}</h2><p>{config.description}</p></div>
            <div className="button-row">
              <a className="secondary" href={viewLink(caseId, { view: generated[caseId], receipt: !generated[caseId] && caseId === 'gp' ? sharedReceipt : '' })}>Open view</a>
              <button type="button" className="secondary" onClick={() => openQR(caseId)}>Show QR</button>
            </div>
          </section>)}
        </div>
        <form className="generation-form" onSubmit={generate}>
          <h2>Generate a patient view</h2>
          <div className="generation-controls">
            <label>Care journey<select value={selected} onChange={event => setSelected(event.target.value)}>
              {Object.entries(cases).map(([id, { title }]) => <option key={id} value={id}>{title}</option>)}
            </select></label>
            <label>Presenter code<input type="password" required autoComplete="off" value={code} onChange={event => setCode(event.target.value)} /></label>
            <button className="primary" type="submit" disabled={generating}>{generating ? 'Generating…' : 'Generate and show QR'}</button>
          </div>
          {error && <p className="service-message" role="alert">{error}</p>}
        </form>
      </div>
      {item && <QRPanel item={item} onClose={() => setItem(null)} />}
    </div>
  </main>;
}

function StaffRoute() {
  const [url, setUrl] = useState(null);
  return <>
    <Staff onShare={href => setUrl(new URL(href, window.location.origin).href)} />
    {url && <div className="staff-share"><QRPanel item={{ title: 'GP appointment', url }} onClose={() => setUrl(null)} /></div>}
  </>;
}

function PatientRoute({ caseId }) {
  const params = new URLSearchParams(location.search);
  const token = params.get('view');
  const receipt = params.get('receipt');
  const [model, setModel] = useState(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token && !receipt) return;
    const controller = new AbortController();
    const query = new URLSearchParams(token ? { token } : { receipt });

    fetch('/api/view?' + query, { signal: controller.signal }).then(async res => {
      if (!res.ok) throw new Error('This shared update is unavailable. You can still open the standard view.');
      const payload = await res.json();
      if (payload.caseId !== caseId) throw new Error('This update belongs to another care journey.');
      setModel({ ...payload.model, state: payload.state });
      setVoiceAvailable(payload.voiceAvailable === true);
    }).catch(error => {
      if (error.name !== 'AbortError') setMessage(error.message);
    });

    return () => controller.abort();
  }, [caseId, token, receipt]);

  useEffect(() => () => { if (voiceUrl) URL.revokeObjectURL(voiceUrl); }, [voiceUrl]);

  async function readAloud() {
    setVoiceBusy(true);
    setMessage('');
    try {
      const url = voiceUrl || URL.createObjectURL(await (await post('/api/voice', { token })).blob());
      if (!voiceUrl) setVoiceUrl(url);
      const audio = document.getElementById('patient-playback');
      audio.src = url;
      await audio.play();
    } catch {
      setMessage('Audio could not start. Use the audio player or the device read-out.');
    } finally {
      setVoiceBusy(false);
    }
  }

  return <main className="live-shell patient-shell">
    <Patient caseId={caseId} model={model} message={message} onVoice={voiceAvailable ? readAloud : undefined} voiceBusy={voiceBusy} />
    {caseId === 'ward' && voiceAvailable && <audio id="patient-playback" controls hidden={!voiceUrl} />}
  </main>;
}

export default function App() {
  const path = location.pathname.replace(/\/$/, '') || '/';
  if (path === '/staff') return <StaffRoute />;

  const caseId = path.startsWith('/patient/') ? path.slice('/patient/'.length) : '';
  return <>
    <Header />
    {Object.hasOwn(cases, caseId) ? <PatientRoute caseId={caseId} /> :
      path === '/' ? <Home /> :
      <main className="live-shell"><h1>Page unavailable</h1><a href="/">Patient care updates</a></main>}
  </>;
}
