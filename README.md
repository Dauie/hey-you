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

Hey You includes English, Canadian French, Brazilian Portuguese (`pt-BR`), and Romanian (`ro`). The browser selects a bundled catalog from its interface language. French variants use Canadian French. Other unsupported languages use English. Hey You does not use the current page or your location to select a language.

Changing the interface language does not translate your saved reminders or change their schedules. Calendar exports keep the saved text unless you choose a private title.

## Appearance

Open **Settings** in the popup to choose a theme or turn off toolbar motion. The browser saves these choices in the current profile.

- Light: Day Shift (default), Tidepool, Rosewood, and Lemon Ink.
- Dark: After Hours, Darkroom, Low Tide, and Ember.

To make an optional donation, open [Ko-fi](https://ko-fi.com/marchingbear) from the popup footer or **Settings**. Donations do not change any features.

## How it works

- Write what you want to do. Pick a date and time. If the clock skips that time, choose another time. If the clock repeats it, Hey You uses the first occurrence.
- When **Later** or a repeat schedule moves an existing reminder into a clock gap, the browser moves that occurrence forward by the gap.
- Select **Attach the current page** if you want to save a link with the reminder.
- For a follow-up or promise, open the date and time controls. Choose **Daily**, **Weekly**, **Monthly**, or **Yearly** under **Repeat**. New reminders do not repeat by default.
- **Done** and **Skip this occurrence** move a repeating reminder to its next scheduled time. **Later** does not change the repeat schedule.
- A monthly reminder for the 31st uses the last day of shorter months. A yearly reminder for February 29 uses February 28 in other years.
- Select **Remove repeating reminder** to stop the series. For a birthday, you can also set a yearly reminder one week early.
- Bedhead perks up once when a reminder is due. The toolbar keeps a still icon and the due count. It does not repeat the motion for missed reminders.
- **Ready now** shows due reminders first, with **Done** and **Later** available directly. Click a notification to open the due reminder or the list.
- **Later** moves a reminder one day forward. **Let it go** skips a one-time reminder. **Skip this year** keeps future yearly reminders.
- **Calendar** downloads one event. **Export calendar** lets you choose several reminders and download one `.ics` file.
- Each repeating reminder or birthday exports as one event, not a recurring series. Check event alerts after you import the file.
- Calendar events use the reminder text as the title. Choose **Personal reminder** to keep the text out of the file and its alerts. Exports never include the attached link.

## Privacy and delivery

See the [privacy policy](PRIVACY.md) for what Hey You saves and shares.

Keep the browser running to receive reminder notifications. Hey You checks for missed reminders when the browser starts. Notification settings can block alerts. **Ready now** still shows reminders that are due.

An imported calendar event is a separate copy. Changes in the extension do not change the copy. Your calendar provider can store event details if you import them.

Uninstalling the extension removes its browser data. Hey You does not back up or sync reminders.

## Check

Run `npm run check` and `npm test`. The extension has no dependencies or build step.

## Firefox Add-ons and Opera Add-ons (desktop)

Run `python tools/package_stores.py` from this checkout. The packager uses Python 3 and its standard library. It does not sign, upload, or change the Chrome pilot ZIP.

| Store | Local package | Test installation |
| --- | --- | --- |
| [Firefox Add-ons](https://addons.mozilla.org/developers/) | `dist/hey-you-0.6.0-firefox.zip` | In Firefox 142 or later, open `about:debugging#/runtime/this-firefox`. Select **Load Temporary Add-on** and choose the ZIP. |
| [Opera Add-ons](https://addons.opera.com/developer/) | `dist/hey-you-0.6.0-opera.zip` | Extract the ZIP. Enable developer mode in `opera://extensions`. Select **Load unpacked** and choose the folder that contains `manifest.json`. |

Firefox uses the same background module in an event page. Opera uses a service worker. Both packages have the same interface, permissions and reminder storage format. Each browser keeps its own reminders.

- **Listing:** Use the name **Hey You** and the listing copy below. AMO category: **Alerts & Updates**. Opera category: **Productivity**. Use the included MIT license.
- **Media:** Use the 128 px Bedhead icon. Use Firefox captures for AMO. Use the 612 × 408 Opera captures for Opera Add-ons.
- **Review notes:** No account or credentials are required. Save a reminder for a minute from now. Keep the browser open. Check the due badge and the generic notification.
- Open **Ready now**. Select **Later** to move a reminder forward one day. Use **Calendar** to preview and download a named or private event. Exports omit the attached link.
- **Privacy:** The Firefox manifest declares no required data collection. Storage is local. Calendar downloads and external navigation require a user action. Review [PRIVACY.md](PRIVACY.md) before completing either store form.
- **Version 0.5.2 verification:** On Windows, the Firefox 142 and Opera 141 toolbar popups were tested in English, Canadian French, and Brazilian Portuguese. Firefox delivered a timed reminder with all extension views closed. The Firefox package passed `web-ext lint --warnings-as-errors`.
- **Signing:** Keep the Firefox ID `hey-you@marchingbearlabs` for updates. Submit to AMO as a listed desktop extension only after approval. Mozilla signs approved releases. A temporary installation does not persist across restarts.
- If Opera requests a packed CRX, use Opera’s [Pack extension](https://help.opera.com/en/extensions/basics/) on the extracted folder. Keep the publisher’s private key outside the extension and source repository. Do not rename a ZIP to CRX.
- Verify the public privacy policy shows the current browser-neutral text. Provide the publisher contact and confirm the store terms yourself. Do not submit without release approval.

## Chrome Web Store release

- Run `python tools/package_stores.py`. Test `dist/hey-you-0.6.0-chrome.zip`. Earlier packages do not include repeat schedules.
- Keep `manifest.json`, `LICENSE`, and `_locales/` at the root of the pilot ZIP.
- Extract `dist/hey-you-store-images.zip` for the dashboard image uploads. Do not upload this archive as the extension package.
- Use `icon-128.png` for the store icon. It matches `src/icon.png` in the extension package.
- Use both images in `global/screenshots/` for English. Use `localized/fr/` and `localized/pt_BR/` for the matching localized screenshots.
- Use `global/promo-small.png` and `global/promo-marquee.png` for the global tiles. Their source artwork is in `assets/store-promo-*.svg`.
- Leave both optional video fields blank unless you have a YouTube URL for a promo video.
- Lead with the premise: **Hey You helps you remember to reach out. Set a reminder to ask how it went, call on a birthday, or keep a small promise. Hey You reminds you. You send the message or make the call.**
- For the French listing, use the matching screenshots in `dist/store/fr/`. The suggested copy is: **Pensez à prendre des nouvelles. Créez un rappel pour demander à quelqu’un comment s’est passée son entrevue, appeler pour un anniversaire ou tenir une petite promesse. Hey You vous le rappelle. C’est vous qui écrivez ou qui appelez.**
- For the Brazilian Portuguese listing, use the screenshots in `dist/store/pt_BR/`. The suggested copy is: **Lembre de dar um alô. Crie um lembrete para perguntar como foi a entrevista, ligar no aniversário ou cumprir uma pequena promessa. O Hey You avisa na hora. Quem manda a mensagem ou faz a ligação é você.**
- For the Romanian listing, use this suggested copy: **Amintește-ți să iei legătura cu cei dragi. Creează un memento ca să întrebi cum a fost la interviu, să suni de ziua cuiva sau să te ții de o promisiune. Hey You îți amintește. Tu trimiți mesajul sau dai telefon.**
- Use the [public privacy policy](https://github.com/Dauie/hey-you/blob/main/PRIVACY.md) in the Privacy practices tab. Verify that it shows the current policy without sign-in before submission.
- State the single purpose: **Set and manage personal reminders for friends and family.**
- Explain `storage` for local reminders and settings, `alarms` for due checks, and `notifications` for generic alerts.
- Explain `activeTab` for the optional page link. It applies only after the user opens the extension from that page.
- Declare no remote code. Match the data disclosures to the privacy policy.
- Test a timed alert after Chrome restarts. Verify a phone alert after you import an event into a synced calendar.
- Get release approval before you submit the listing.
