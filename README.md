# NeverLost

![NeverLost cover showing a patient checking her phone in a bright outpatient waiting area](assets/readme/neverlost-cover.webp)

A GP referral can be sent before a specialist appointment is booked. A patient in A&E or on a ward can face the same uncertainty about what happens next. NeverLost turns each care status into a phone view that shows what has happened, what is still pending and what the patient can do now. Staff review the booking and control when the patient update is shared.

[Open the presenter](https://neverlost-care-journey.vercel.app/) · [Try the staff workstation](https://neverlost-care-journey.vercel.app/staff)

## Three patient journeys

<table>
  <tr>
    <th scope="col"><a href="https://neverlost-care-journey.vercel.app/patient/ae">A&amp;E waiting</a></th>
    <th scope="col"><a href="https://neverlost-care-journey.vercel.app/patient/ward">Surgery preparation</a></th>
    <th scope="col"><a href="https://neverlost-care-journey.vercel.app/patient/gp">GP referral</a></th>
  </tr>
  <tr>
    <td><img src="assets/readme/screenshots/ae-waiting.jpg" width="240" alt="A&amp;E patient view showing a 25–40 minute estimate and the next action"></td>
    <td><img src="assets/readme/screenshots/ward-accessible.jpg" width="240" alt="Ward patient view with Larger text enabled and a Use device voice control"></td>
    <td><img src="assets/readme/screenshots/gp-referral.jpg" width="240" alt="GP patient view showing that the cardiology referral is waiting for a booking"></td>
  </tr>
  <tr>
    <td>Estimated wait and one immediate action for a quick check under stress.</td>
    <td>Preparation status, larger text and spoken playback for low-vision or eyes-free use.</td>
    <td>Who owns the next step and whether the appointment is confirmed.</td>
  </tr>
</table>

## Follow a referral from the GP to the patient

The staff workstation opens the **GP clinical record**, then hands the referral to the **NHS e-Referral Service** worklist and **Riverside Outpatients** diary. The handoff follows an indirect booking example where the provider takes over booking. [NHS England provider booking guidance](https://digital.nhs.uk/services/e-referral-service/document-library/independent-sector-provider-guidance#how-will-patients-book-their-appointments)

![Referral diagram showing the GP record, referral acceptance, provider diary verification and the patient's signed link](assets/readme/diagrams/referral-flow.png)

[Editable Excalidraw source](assets/readme/diagrams/referral-flow.excalidraw)

1. In the [staff workstation](https://neverlost-care-journey.vercel.app/staff), open referral **R-2048** and select **Accept for booking**.
2. Select **10:40** and **Save appointment**. Choose **Find appointment** to reopen the diary record and review the reference, slot and room. **Verify booking** checks that the stored record matches the intended booking.
3. **Human in the loop.** After the diary match, a staff member chooses **Publish patient update** to share the confirmed appointment by QR or link. The signed demo receipt lasts eight hours.

<details>
<summary>See the GP clinical record and NHS e-Referral worklist</summary>

![GP clinical record showing the outgoing cardiology referral and provider handover](assets/readme/screenshots/gp-clinical-record.jpg)

![NHS e-Referral Service worklist showing R-2048 awaiting booking](assets/readme/screenshots/nhs-referral-worklist.jpg)

</details>

![Provider diary showing the verified 10:40 cardiology booking, with Publish patient update available](assets/readme/screenshots/referral-verified.jpg)

<details>
<summary>See the published appointment on the patient’s phone</summary>

<img src="assets/readme/screenshots/gp-booked.jpg" width="300" alt="The published cardiology appointment for Wednesday 9 December at 10:40 with the next action">

</details>

## Share a patient view

In the presenter, **Show QR** shares a standard view. With the private presenter code, **Generate and show QR** adapts the copy and step order for the selected journey. Generated links last two hours. A generated ward link can play OpenAI narration for the first 20 minutes. Device voice is available on the ward view.

<details>
<summary>Presenter screenshot with a scannable A&amp;E QR</summary>

![Hosted presenter showing the standard A&amp;E QR code and its patient view link](assets/readme/screenshots/presenter-qr.jpg)

</details>

## Application architecture

![Architecture diagram showing React, the Node API, OpenAI Responses and ward speech, and the signed QR link back to the patient](assets/readme/diagrams/patient-view-architecture.png)

[Editable Excalidraw source](assets/readme/diagrams/patient-view-architecture.excalidraw)

- **React and Vite** render the staff, presenter and patient screens. The staff demo saves the diary record in the browser and reads it back before enabling publication.
- **Node API** handlers run on Vercel and on the local server. The server signs generated selections and demo booking receipts. Opening a signed view validates the token and resolves the approved content.
- **OpenAI Responses** selects title, summary and action indexes and orders approved step IDs. The server validates the selection. Appointment details, wait estimates and clinical copy come from the case definitions. **OpenAI text-to-speech** reads the approved ward script.

[Case definitions](lib/cases.js) · [OpenAI integration](lib/ai.js) · [Token signing](lib/tokens.js)

## Workstation automation and privacy

In the live H Platform run, the visual cloud browser operated the GP clinical record, NHS e-Referral worklist and Riverside provider diary. The agent verified booking `BOOK-DEC09-1040` for referral `R-2048` at **10:40** and attached the challenge-bound JSON receipt. A staff member controls publication separately. [H Platform session](https://platform.hcompany.ai/agents/sessions/783010fe-0a45-475f-abce-6ca898e999c6)

![Recording of the H Platform agent opening the GP referral, accepting it in the NHS e-Referral worklist, and verifying the 10:40 booking in the provider diary](assets/readme/h-platform-demo.gif)

![Privacy diagram showing local allowlisted screen attributes and the separate optional H Workstation flow with a challenge-bound download](assets/readme/diagrams/privacy-and-workstation.png)

[Editable Excalidraw source](assets/readme/diagrams/privacy-and-workstation.excalidraw)

The hosted workstation contains an identifier-free fictional referral and runs independently of NHS systems. The [local action guard](automation/privacy-filter.mjs) reads designated screen, state, case and control attributes. It keeps the observation in the browser and rejects unexpected values. The H cloud browser opens the identifier-free demo directly. Clinical use would require filtering at the Trust boundary before any content reaches a remote agent.

The optional [Python runner](automation/h-workstation.py) configures an ephemeral [H Workstation](https://hub.hcompany.ai/agents-api/workstation) to verify the same booking on the approved host. It checks the expected referral, time, outcome and per-run challenge in the downloaded JSON. The SDK runner was checked in plan mode.

```sh
python3 automation/h-workstation.py --url https://neverlost-care-journey.vercel.app/staff
```

To run the hosted automation with authorised access, install `hai-agents`, provide `HAI_API_KEY` in the environment and add `--allowed-host neverlost-care-journey.vercel.app --live`.

## Run locally

```sh
npm ci
npm start
```

Open [localhost:8767](http://localhost:8767/). The three standard patient views work without an API key. Set server-side `OPENAI_API_KEY` and `NEVERLOST_PRESENTER_CODE` to enable generation. Set `NEVERLOST_SIGNING_SECRET` on Vercel or to keep local links valid across restarts.

```sh
node --test automation/privacy-filter.test.mjs
```
