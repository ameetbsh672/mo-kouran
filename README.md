# Mo Kouran

Offline electricity bill checker for homes in Mauritius on CEB tariffs 110A, 110, 120 and 140. It predicts the next bill from meter readings, checks a bill that has arrived, and keeps dated readings with photos. It can follow more than one meter, in Kreol, French or English.

- `npx expo start --go --lan` runs it in Expo Go (SDK 58)
- `npm test` checks the calculations
- `npm run typecheck` and `npm run lint`

`src/lib/power.ts` holds all the calculations and the saved data shape. `src/lib/rules.ts` holds every rate, with its date and source.

<!-- screenshots:start -->
<table>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/forecast.png" width="240" alt="What the next bill will cost"><br>What the next bill will cost</td>
    <td align="center" valign="top"><img src="docs/screenshots/readings.png" width="240" alt="Units a month and every reading"><br>Units a month and every reading</td>
    <td align="center" valign="top"><img src="docs/screenshots/bill.png" width="240" alt="A catch-up bill, checked both ways"><br>A catch-up bill, checked both ways</td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/rates.png" width="240" alt="Type in new rates when they change"><br>Type in new rates when they change</td>
  </tr>
</table>

<sub>Rendered in a browser. System controls look different on a phone.</sub>
<!-- screenshots:end -->

## What the tariff notices settled

Read on 30 December 2026 in [General Notice 473 of 2026](https://ceb.mu/files/files/publications/regulations/electricity_tariff_2026.pdf), [General Notice 1804 of 2022](https://ceb.mu/files/files/tariffs/Tariff_Schedule_Feb2023_URA.pdf) and CEB's [meter rental rates](https://ceb.mu/files/files/tariffs/Meter%20Rental%20Rates.pdf):

- **Meter rent** is Rs 20 a month for a single-phase meter and Rs 120 for a three-phase one. The app adds it, so its "whole bill" figure is energy plus rent. A bill can also be checked on its energy line alone.
- **Rounding:** bills are rounded to the nearest rupee.
- **Tariff by declared load:** 110 is up to 300 W, 120 is 301 to 5,000 W, 140 is above that. 110A is the social tariff, unchanged in 2026.
- **Rates before May 2026** are built in from 1 February 2023, so older bills can be checked.
- **A rate change inside a bill:** the 2026 notice says bills for May 2026 are pro rata by day. The app prices all the units at each set of rates and weighs the results by days. The notice does not say how the steps apply to each part, so this is our reading of it.

## Still open

- **Try it on a phone.** So far it has run in a browser, and its Android bundle compiles. The camera, date picker, PDF sharing, and backup and restore need a real device.
- **Reproduce five real bills** before release. No real bill has been checked yet.
- **Steps on catch-up bills:** the notices give rates "per month or part thereof" and say nothing about bills of several months. The app shows both figures and words it as a question for CEB.
- **Short and long months:** steps are not scaled for bills of 28 or 33 days, for the same reason. Test this on real bills.
- **Other bill lines** beyond energy and meter rent were not confirmed.
- **Kreol:** have a fluent speaker check `src/lib/i18n.ts`.
- `app.json` blocks the `INTERNET` permission. A development build needs it to reach Metro, so remove that line for one.
