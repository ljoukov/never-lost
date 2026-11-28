# NeverLost care updates

- [Presenter and QR codes](https://neverlost-care-journey.vercel.app/)
- [Staff workstation](https://neverlost-care-journey.vercel.app/staff)
- Patient views for [A&E](https://neverlost-care-journey.vercel.app/patient/ae), [surgery preparation](https://neverlost-care-journey.vercel.app/patient/ward), and [GP referral](https://neverlost-care-journey.vercel.app/patient/gp).

## Present

Choose **Show QR** to share a standard view. To use OpenAI, choose a care journey, enter the private presenter code and select **Generate and show QR**. The signed link carries the generated selection for two hours. Generate the ward view shortly before presenting to enable the AI-generated voice for 20 minutes. A device read-out and larger text are also available.

From the staff workstation, open referral **R-2048**, accept it, select **10:40**, and save. Select **Find appointment** and **Verify booking** to check the stored diary record. **Publish patient update** then provides the patient link, QR and the option to generate a view for the booked state.

## H-platform and privacy

The hosted workstation uses fictional, identifier-free records, including the opaque reference R-2048. It contains no NHS connection or patient-input fields. The local privacy guard constructs an observation from allowlisted screen, state, referral and action values. It rejects unknown page states and unauthorised actions. It does not ingest or forward pixels, raw DOM, page text, history or personal identifiers. For a real clinical workstation the guard belongs on the Trust-controlled boundary. Only a clean structured observation should leave it. H Workstation automation is scoped to the hosted fixture.

The optional runner creates a Vercel-origin-bound H Company agent, books the referral and independently checks a challenge-bound browser download. The H account was unavailable and a live H session was not run.

```sh
python3 automation/h-workstation.py --url https://neverlost-care-journey.vercel.app/staff
```

With authorised access, add `--allowed-host neverlost-care-journey.vercel.app --live` and provide `HAI_API_KEY` through the environment. The runner uses the official `hai-agents` SDK. The tab-visible booking status is independently checked before issuing the receipt.

## Local development

```sh
npm ci
npm start
node --test automation/privacy-filter.test.mjs
```

The local server runs on port 8767. For live generation configure `OPENAI_API_KEY` and `NEVERLOST_PRESENTER_CODE` in the server environment. Vercel also requires the server-only `NEVERLOST_SIGNING_SECRET`. Never put keys in the browser bundle or patient link.

OpenAI selects from approved scenario-specific labels, copy and step order. The React layout and data fields are controlled, and the model cannot change appointment times, wait estimates or clinical facts. The ward narration uses an approved script. The public website, live generation for all three scenarios, signed GP booking view, and MP3 output were verified.
