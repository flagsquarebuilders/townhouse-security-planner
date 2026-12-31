# Townhouse Security Planner

A small browser tool that turns a description of a townhouse into a security plan: which locks, sensors, cameras, lights and alarms to fit, how many, and where.

**[Open the planner](https://flagsquarebuilders.github.io/townhouse-security-planner/)**

![The planner showing a two-floor home](docs/screenshot.png)

Townhouses have their own pattern of weak points. They are narrow, share side walls, often have a roof door that people forget, and are sometimes split into one home per floor. General home security checklists miss most of that.

## What it does

- Handles a whole townhouse of one to five floors, or a single ground, middle or top floor home
- Counts locks, window locks, door sensors, motion sensors, cameras and lights from your doors, windows and yards
- Places smoke, gas leak and carbon monoxide alarms, with the right gas detector height for piped gas or LPG
- Sizes the recording disk and the backup battery for power cuts
- Puts the work in order, so locks and fire safety come before cameras
- Totals a budget from prices you type in, after taking off what you already own
- Prints cleanly, or copies as plain text to send to an installer

It has no dependencies, no build step, no tracking and no server. Nothing you enter is saved or sent.

## Run it

Open `index.html` in a browser. To host your own copy, serve the folder from any static host.

Run the tests with Node 20 or later:

```
npm test
```

## How the numbers are worked out

All rules live in [`js/planner.js`](js/planner.js), separate from the page.

| Result | Rule |
| --- | --- |
| Smoke alarms | One per bedroom plus one per level |
| Carbon monoxide alarms | One per level when the home uses gas |
| Locks and strike plates | One per outside door, plus a private roof door |
| Door sensors | Every locked door and glass door |
| Recording storage | cameras × Mbps × 10.8 GB × days, with 10% of the disk kept free |
| Backup battery | (10 W router + 15 W recorder + 6 W per camera) × hours ÷ 0.85 inverter efficiency |
| Battery size | At 12 V, using 50% of a lead-acid battery or 80% of a lithium one |

The wattages are typical figures. Check the labels on your own equipment and change `ASSUMPTIONS` if they differ.

Alarm placement follows published fire service advice, including the [NFPA smoke alarm sheet](https://statefireschool.delaware.gov/wp-content/uploads/sites/114/2019/03/SmokeAlarmsAtHome.pdf) and the [Miami-Dade guidance on window bars](https://www.miamidade.gov/global/fire/safety-burglar-bars.page). Always follow the height given by the maker of your gas detector.

## Limits

This is a planning aid, not a professional survey. Local building and fire rules come first. Gas and mains wiring work needs a qualified person.

## Contributing

Bug reports and corrections to the rules are welcome. Please add or update a test in `test/planner.test.js` when changing a rule.

## About

Made and maintained by [Flag Square Builders](https://flagsquarebuilders.com/), a builder in Lahore, Pakistan, that offers [townhouses for sale in Lahore on installments](https://flagsquarebuilders.com/townhouses-for-sale-in-lahore/). [Pine Residencia](https://flagsquarebuilders.com/projects/pine-residencia/), a community of 2BHK townhouses in Union Town, Lahore, is a project of Flag Square Builders.

Released under the [MIT licence](LICENSE).
