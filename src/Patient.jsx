import React, { useEffect, useRef, useState } from 'react';
import './patient.css';

export const patientCases = {
  ae: {
    title: 'Your A&E visit',
    status: 'Waiting for assessment',
    estimate: '25–40 minutes',
    estimateFor: 'Estimated wait for initial assessment',
    queueNote: 'Staff see people based on how urgently they need care. The estimate can change. If you feel worse, tell a member of staff right away.',
    next: 'Stay near the waiting area. Tell a member of staff if you feel worse or need help.',
    timeline: [
      { label: 'Check-in', detail: 'Reception has your arrival details.' },
      { label: 'Assessment', detail: 'A member of the clinical team will call you.' },
    ],
  },
  ward: {
    title: 'Before your operation',
    status: 'Your team is checking that you are ready',
    note: 'Your ward team will confirm when you can go to theatre.',
    next: 'Use your call bell if you need help or have a question about what happens next.',
  },
  gp: {
    title: 'Your specialist referral',
    status: 'Waiting for an appointment',
    service: 'Cardiology clinic',
    reference: 'R-2048',
    update: 'Monday 30 November',
    next: 'Wait for the clinic to contact you. If you have not heard by Monday 30 November, call the booking team using the number in your referral letter or message.',
    timeline: [
      { label: 'GP practice', detail: 'Sent your referral.' },
      { label: 'Specialist clinic', detail: 'Received your referral.' },
      { label: 'Clinic bookings team', detail: 'Arranging an appointment.' },
    ],
  },
};

const confirmedReferral = {
  ...patientCases.gp,
  status: 'Appointment booked',
  date: 'Wednesday 9 December 2026',
  time: '10:40',
  next: 'Keep the date and time. If you need to change your appointment or ask for help attending, contact the clinic booking team.',
  timeline: [
    { label: 'GP practice', detail: 'Sent your referral.' },
    { label: 'Cardiology clinic', detail: 'Accepted your referral.' },
    { label: 'Clinic bookings team', detail: 'Confirmed your appointment.' },
  ],
};

function asText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function readModel(model) {
  if (!model || typeof model !== 'object') return null;
  const title = asText(model.title);
  const summary = asText(model.summary);
  const nextAction = asText(model.nextAction);
  const steps = Array.isArray(model.steps) ? model.steps
    .map(step => ({ label: asText(step?.label), detail: asText(step?.detail) }))
    .filter(step => step.label && step.detail)
    .slice(0, 4) : [];
  if (!title || !summary || !nextAction) return null;
  return { title, summary, nextAction, steps };
}

function Timeline({ steps }) {
  return <ol className="patient-timeline">
    {steps.map((step, index) => (
      <li key={index}><strong>{step.label}</strong><span>{step.detail}</span></li>
    ))}
  </ol>;
}

function Next({ children }) {
  return <section className="patient-next" aria-label="What to do now">
    <h2>What to do now</h2>
    <p>{children}</p>
  </section>;
}

function Emergency({ facts, guidance }) {
  return <>
    <h1>{guidance?.title || facts.title}</h1>
    <div className="patient-ae-layout">
      <section className="patient-wait">
        <p>{facts.status}</p>
        <h2>{facts.estimate}</h2>
        <p>{facts.estimateFor}</p>
        <p className="patient-note">{facts.queueNote}</p>
      </section>
      <div className="patient-ae-actions">
        <Next>{guidance?.nextAction || facts.next}</Next>
        <section aria-label="Visit progress">
          <h2>Where you are now</h2>
          {guidance && <p>{guidance.summary}</p>}
          <Timeline steps={guidance?.steps.length ? guidance.steps : facts.timeline} />
        </section>
      </div>
    </div>
  </>;
}

function useDeviceVoice(facts) {
  const [speaking, setSpeaking] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const clip = useRef(null);
  const synth = typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function'
    ? window.speechSynthesis : null;

  useEffect(() => () => {
    if (clip.current) { clip.current = null; synth?.cancel(); }
  }, [synth]);

  function speakOrStop() {
    if (clip.current) {
      clip.current = null;
      synth.cancel();
      setSpeaking(false);
      setAnnouncement('Reading stopped.');
      return;
    }
    const voice = synth?.getVoices().find(item => item.localService && item.lang.toLowerCase().startsWith('en'));
    if (!voice) {
      setAnnouncement('No device voice is available. The text version is below.');
      return;
    }
    const words = [facts.title, facts.status, facts.note, facts.next].join('. ');
    const speech = new SpeechSynthesisUtterance(words);
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.rate = 0.94;
    clip.current = speech;
    setSpeaking(true);
    setAnnouncement('');
    speech.onend = speech.onerror = () => {
      if (clip.current !== speech) return;
      clip.current = null;
      setSpeaking(false);
    };
    synth.speak(speech);
  }

  return { speaking, announcement, speakOrStop };
}

function Ward({ facts, guidance, onVoice, voiceBusy }) {
  const [large, setLarge] = useState(false);
  const device = useDeviceVoice(facts);
  return <div className={large ? 'patient-ward patient-extra-large' : 'patient-ward'}>
    <h1>{guidance?.title || facts.title}</h1>
    <div className="patient-controls" aria-label="Reading options">
      {onVoice && <div className="patient-ai-voice">
        <button className="patient-primary" type="button" onClick={onVoice} disabled={voiceBusy} aria-describedby="patient-ai-voice-note">
          {voiceBusy ? 'Preparing audio…' : 'Read my update aloud'}
        </button>
        <span id="patient-ai-voice-note">AI-generated voice</span>
      </div>}
      <button className="patient-secondary" type="button" onClick={device.speakOrStop}>
        {device.speaking ? 'Stop device voice' : 'Use device voice'}
      </button>
      <label className="patient-large-toggle"><input type="checkbox" checked={large} onChange={event => setLarge(event.target.checked)} /> Larger text</label>
    </div>
    {device.announcement && <p className="patient-notice" role="status">{device.announcement}</p>}
    <section className="patient-ward-status" aria-label="Operation progress">
      <h2>{facts.status}</h2>
      <p>{guidance?.summary || facts.note}</p>
    </section>
    <Next>{guidance?.nextAction || facts.next}</Next>
    {guidance?.steps.length > 0 && <details className="patient-ward-details">
      <summary>More about your next steps</summary>
      <Timeline steps={guidance.steps} />
    </details>}
  </div>;
}

function Referral({ facts, guidance }) {
  return <>
    <h1>{guidance?.title || facts.title}</h1>
    <div className="patient-referral">
      <div>
        <h2>{facts.service}</h2>
        <dl className="patient-referral-facts">
          <div><dt>Current status</dt><dd>{facts.status}</dd></div>
          <div><dt>Booking reference</dt><dd>{facts.reference}</dd></div>
          {facts.date
            ? <><div><dt>Date</dt><dd>{facts.date}</dd></div><div><dt>Time</dt><dd>{facts.time}</dd></div></>
            : <div><dt>Next update</dt><dd>{facts.update}</dd></div>}
        </dl>
      </div>
      <section aria-label="Referral progress">
        <h2>Who has your referral</h2>
        {guidance && <p>{guidance.summary}</p>}
        <Timeline steps={guidance?.steps.length ? guidance.steps : facts.timeline} />
      </section>
    </div>
    <Next>{guidance?.nextAction || facts.next}</Next>
  </>;
}

export default function Patient({ caseId, model, onVoice, voiceBusy, generating, message }) {
  const current = Object.hasOwn(patientCases, caseId) ? caseId : 'ae';
  const facts = current === 'gp' && model?.state === 'booked' ? confirmedReferral : patientCases[current];
  const guidance = readModel(model);
  return <main className={`patient-page patient-${current}-page`} aria-busy={generating || undefined}>
    {current === 'ae' && <Emergency facts={facts} guidance={guidance} />}
    {current === 'ward' && <Ward facts={facts} guidance={guidance} onVoice={onVoice} voiceBusy={voiceBusy} />}
    {current === 'gp' && <Referral facts={facts} guidance={guidance} />}
    {asText(message) && <p className="patient-notice" role="status">{message}</p>}
  </main>;
}
