# Hey You

Remember to ask how it went, call on a birthday, or keep a small promise.

Hey You is free to use. Marching Bear Labs releases the source under the [MIT license](LICENSE).

## Try it in Chrome

1. Open `chrome://extensions`.
2. Turn on Developer mode.
3. Select **Load unpacked**.
4. Select this project's `src/` folder.
5. Open **Hey You** from the Extensions menu. You can also use Alt+Shift+Y if Chrome assigns the shortcut.

To keep reminders from the earlier prototype, reload the existing extension in Chrome. Do not remove it first.

## Interface language

The pilot includes English, Canadian French, and Brazilian Portuguese (`pt-BR`). Chrome selects a bundled catalog from its interface language. French variants use Canadian French. Other unsupported languages use English. Hey You does not use the current page or your location to select a language.

Changing the interface language does not translate your saved reminders or change their schedules. Calendar exports keep the saved text unless you choose a private title.

## Appearance

Open **Settings** in the popup to choose a theme or turn off toolbar motion. Chrome saves these choices in the current profile.

- Light: Day Shift (default), Tidepool, Rosewood, and Lemon Ink.
- Dark: After Hours, Darkroom, Low Tide, and Ember.

To make an optional donation, open [Ko-fi](https://ko-fi.com/marchingbear) from the popup footer or **Settings**. Donations do not change any features.

## How it works

- Write what you want to do. Pick a date and time. If the clock skips that time, choose another time. If the clock repeats it, Hey You uses the first occurrence.
- When **Later** or an annual recurrence moves an existing reminder into a clock gap, Chrome moves that occurrence forward by the gap.
- Select **Attach the current page** if you want to save a link with the reminder.
- For a birthday, you can also set a yearly reminder one week early.
- Bedhead perks up once when a reminder is due. The toolbar keeps a still icon and the due count. It does not repeat the motion for missed reminders.
- **Ready now** shows due reminders first, with **Done** and **Later** available directly. Click a notification to open the due reminder or the list.
- **Later** moves a reminder one day forward. **Let it go** skips a one-time reminder. **Skip this year** keeps future yearly reminders.
- **Calendar** downloads one event. **Export calendar** lets you choose several reminders and download one `.ics` file.
- Each birthday exports as one event, not a recurring series. Check event alerts after you import the file.
- Calendar events use the reminder text as the title. Choose **Personal reminder** to keep the text out of the file and its alerts. Exports never include the attached link.

## Privacy and delivery

See the [privacy policy](PRIVACY.md) for what Hey You saves and shares.

Chrome must run to deliver a browser reminder. Hey You checks for missed reminders when Chrome starts. Notification settings can block alerts. **Ready now** still shows reminders that are due.

An imported calendar event is a separate copy. Changes in the extension do not change the copy. Your calendar provider can store event details if you import them.

Uninstalling the extension removes its browser data. Hey You does not back up or sync reminders.

## Check

Run `npm run check` and `npm test`. The extension has no dependencies or build step.

## Chrome Web Store release

- Test the three-language pilot package, `dist/hey-you-0.5.1-pilot.zip`. The earlier Canadian pilot does not include Brazilian Portuguese.
- Keep `manifest.json`, `LICENSE`, and `_locales/` at the root of the pilot ZIP.
- Extract `dist/hey-you-store-images.zip` for the dashboard image uploads. Do not upload this archive as the extension package.
- Use `icon-128.png` for the store icon. It matches `src/icon.png` in the extension package.
- Use both images in `global/screenshots/` for English. Use `localized/fr/` and `localized/pt_BR/` for the matching localized screenshots.
- Use `global/promo-small.png` and `global/promo-marquee.png` for the global tiles. Their source artwork is in `assets/store-promo-*.svg`.
- Leave both optional video fields blank unless you have a YouTube URL for a promo video.
- Lead with the premise: **Hey You helps you remember to reach out. Set a reminder to ask how it went, call on a birthday, or keep a small promise. Hey You reminds you. You send the message or make the call.**
- For the French listing, use the matching screenshots in `dist/store/fr/`. The suggested copy is: **Pensez à prendre des nouvelles. Créez un rappel pour demander à quelqu’un comment s’est passée son entrevue, appeler pour un anniversaire ou tenir une petite promesse. Hey You vous le rappelle. C’est vous qui écrivez ou qui appelez.**
- For the Brazilian Portuguese listing, use the screenshots in `dist/store/pt_BR/`. The suggested copy is: **Lembre de dar um alô. Crie um lembrete para perguntar como foi a entrevista, ligar no aniversário ou cumprir uma pequena promessa. O Hey You avisa na hora. Quem manda a mensagem ou faz a ligação é você.**
- Use the [public privacy policy](https://github.com/Dauie/hey-you/blob/main/PRIVACY.md) in the Privacy practices tab. Verify that it shows the current policy without sign-in before submission.
- State the single purpose: **Set and manage personal reminders for friends and family.**
- Explain `storage` for local reminders and settings, `alarms` for due checks, and `notifications` for generic alerts.
- Explain `activeTab` for the optional page link. It applies only after the user opens the extension from that page.
- Declare no remote code. Match the data disclosures to the privacy policy.
- Test a timed alert after Chrome restarts. Verify a phone alert after you import an event into a synced calendar.
- Get release approval before you submit the listing.
