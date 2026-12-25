<div align="center">

<img src="./public/icon.svg" width="84" alt="GoverMate logo">

# GoverMate

**Map the bumps. Review the ride. Share the evidence.**

![Version](https://img.shields.io/badge/version-2.0.0-17385C)
![Build](https://img.shields.io/badge/build-local%20prototype-E8A23A)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB)
![Database](https://img.shields.io/badge/database-SQLite-08658B)
![Platform](https://img.shields.io/badge/platform-PWA-13795B)

[Preview](#preview) · [Quick start](#quick-start) · [Try a ride](#try-a-ride) · [Architecture](#architecture) · [Testing](#testing) · [Roadmap](#roadmap)

</div>

GoverMate is a progressive web app for two-wheeler riders and car drivers who want to document rough roads. It pairs GPS locations with road impacts, plots observations on a map and turns each ride into a report you can review and export.

Think of a stretch of road where you hit three bumps on the way to college. Where exactly were they? Which one felt the strongest? GoverMate keeps a record of the time, location and severity of each observation so you can answer those questions after the ride.

> [!IMPORTANT]
> GoverMate is an independent prototype. A phone can register a jolt from a speed breaker, a loose mount or a pothole. Review each observation before sharing it. Impact points carry no monetary value. The app has no government affiliation and does not file claims or issue refunds.

## Preview

**Drive dashboard** · A demo ride with three manually logged impacts. This screenshot shows the schematic map fallback.

![GoverMate drive dashboard with a bike profile, route and impact controls](./docs/drive.png)

<details>
<summary><strong>View the ride analytics dashboard</strong></summary>

![Analytics showing one completed bike ride, three observations and 320 points](./docs/analytics.png)

</details>

## What you can do

| During a ride | After a ride |
| --- | --- |
| Choose a bike or car profile and a demo route or device GPS. | Review the route and observations on a map. |
| Mark small, medium or large impacts manually. | Filter map pins by vehicle type and severity. |
| Enable optional motion sensing on a compatible device. | Compare impact counts and scores across completed rides. |
| Follow distance, duration and speed in the dashboard or full-screen car view. | Save notes, print to PDF, export CSV or JSON, or prepare an email draft. |

The **car view** is a full-screen browser layout. Vehicle profiles are selected manually. This build does not pair with Bluetooth, OBD-II or Android Auto.

## Quick start

You need **Python 3.10 or later** with SQLite support and a modern browser. The server uses the Python standard library, so there are no pip packages or frontend build steps.

### Windows

1. Download and extract the project or clone the repository.
2. Open the folder containing `server.py` and double-click **`start.bat`**.
3. Keep the terminal open and visit [127.0.0.1:8082](http://127.0.0.1:8082) if the browser does not open automatically.

### From a terminal

Run the following command from the directory containing `server.py`.

```bash
python server.py
```

On macOS or Linux, use `python3 server.py` if needed. Open [GoverMate locally](http://127.0.0.1:8082). Press **Ctrl+C** in the terminal to stop the server.

> [!TIP]
> Use the server URL to open the app. Double-clicking `index.html` skips the Python API used for sign-in and saving rides.

## Try a ride

You can complete this walkthrough on a laptop without a GPS sensor.

1. **Create an account.** Pick a username such as `Sneha_Chakure` and a unique password of 10–128 characters. Select **Create account** the first time.
2. **Add a vehicle.** Choose **Bike**, enter a model and use an alias such as `BLUE-01`. Save the profile.
3. **Choose Demo GPS.** Select a city and leave automatic bump simulation off.
4. **Start Ride.** Mark **Small**, **Medium** and **Large** once each. End the ride.
5. **Check the report.** You should see three observations and **320 points**. Add notes and save the report locally.
6. **Export or share.** Use Print / Save PDF, CSV or JSON. For email, review the coordinates, add a verified recipient and attach any photos yourself. Photo previews are temporary.

### How the score works

Each impact adds a fixed number of points based on the selected vehicle and severity.

| Profile | Small | Medium | Large | One of each |
| --- | ---: | ---: | ---: | ---: |
| Bike | 70 | 100 | 150 | **320** |
| Car | 100 | 150 | 200 | **450** |

The score summarizes recorded impacts. Longer routes can accumulate more points simply because they cover more distance. Compare similar journeys using the same vehicle type. Demo rides are labelled and contribute to the dashboard totals.

## Device GPS and motion sensing

| Demo GPS | Real GPS |
| --- | --- |
| Follows a sample route. | Uses the browser's Geolocation API with permission. |
| Optional automatic bumps are off by default. | Simulated bumps are disabled. |
| Works for a desktop walkthrough. | Needs a reliable position fix. Phone motion sensing is optional. |

The default server listens only on the computer running it. A phone on the same Wi-Fi cannot reach the laptop through `127.0.0.1`. Physical phone testing needs a reachable secure origin, typically HTTPS, and device permissions. Keep the app in the foreground.

> [!CAUTION]
> Set up the app while parked. Let a passenger handle manual controls during a ride. Sensor accuracy and background operation still need physical device testing.

## Architecture

```mermaid
flowchart TD
    A[Demo route] --> D[Ride dashboard]
    B[Device GPS and motion] --> D
    C[Manual observations] --> D
    D --> E[Python HTTP API]
    E --> F[(SQLite accounts and sessions)]
    E --> G[(Per-user ride database)]
    G --> E
    E --> H[Reports and analytics]
    H --> I[PDF, CSV and JSON]
```

| Layer | Implementation |
| --- | --- |
| Interface | HTML, CSS and JavaScript modules with light and dark themes |
| Maps | Leaflet and OpenStreetMap tiles with a schematic Canvas fallback |
| Device features | Geolocation, DeviceMotion, Web Audio and speech synthesis |
| Server | Python HTTP handlers for accounts, vehicles, rides and reports |
| Storage | SQLite with separate profile databases and salted password hashes |
| PWA | Web app manifest and service worker for caching interface files |

### Project guide

| File | Where to look |
| --- | --- |
| [server.py](./server.py) | Authentication, database schema, scoring and API routes |
| [public/index.html](./public/index.html) · [styles.css](./public/css/styles.css) | Screens, forms, mobile layout and print styles |
| [app.js](./public/js/app.js) · [api.js](./public/js/api.js) | Ride lifecycle, session handling and server requests |
| [config.js](./public/js/config.js) · [sensors.js](./public/js/sensors.js) | Demo routes, impact categories and motion thresholds |
| [map.js](./public/js/map.js) · [charts.js](./public/js/charts.js) | Map markers and dashboard charts |
| [receipt.js](./public/js/receipt.js) | Personal reports, downloads and email drafts |
| [sw.js](./public/sw.js) · [manifest.json](./public/manifest.json) | App shell caching and installation metadata |
| [test_server.py](./test_server.py) | Backend regression checks |

## Testing

Run the tests from the project folder.

```bash
python -B test_server.py
```

The tests use temporary databases and in-process HTTP requests. They cover account separation, vehicle registration, invalid coordinates, simulated events in GPS mode, score calculation, locked completed rides, authority selection, logout and account deletion.

Expected output for a successful run

```text
bike 320 OK
car 450 OK
All regression checks passed
```

For a browser check, repeat the demo ride, reopen the saved report and compare its points with the dashboard. Then deny location access in Real GPS mode and confirm that the app stays idle.

## Privacy and data storage

- Account and ride databases live in `private/` on the server computer. The database files are unencrypted. Keep them out of Git and any public ZIP.
- Use a vehicle alias. Review exported locations and timestamps before sharing a report or opening a public issue.
- The map provider can receive tile requests for the area being viewed. Fonts and map libraries can also contact external services.
- Deleting an account removes its local profile and sessions. Previously exported files and older project versions remain separate.
- See the [in-app privacy notice](./public/privacy.html) for details.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| Username rejected | Use 3–40 letters A–Z, digits, dots, underscores or hyphens. Replace spaces with underscores. |
| App cannot save | Check that the Python server is still running. Cached screens do not provide offline database writes. |
| Map looks like a grid | The schematic fallback is active. Check your internet connection and reload. |
| Real GPS cannot start | Allow location access, check the secure origin and wait for a more accurate fix. |
| Browser closed during a ride | Sign in again. If prompted, save a partial report. Only previously saved observations can be recovered. |

## Roadmap

- [ ] Measure false detections on speed breakers and uneven surfaces across different phone mounts.
- [ ] Group repeated observations of the same road hazard.
- [ ] Separate demo and device rides in analytics.
- [ ] Add Marathi and Hindi interfaces.
- [ ] Prepare secure hosting and an Android build for closed testing.

## Contributing

For a bug report, include your device, browser, GPS mode, steps to reproduce and expected result. Use a demo route or remove personal details from screenshots. For a code change, run the regression checks and describe the browser flow you tested.

---

Developed by **Sneha Chakure** · Built with [Leaflet](https://leafletjs.com/) and map data from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
