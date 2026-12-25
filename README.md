<div align="center">

<img src="./govermate-banner.svg" width="100%" alt="GoverMate — Road impact tracker. Map the bumps. Review the ride.">

<br><br>

<a href="https://govermate.onrender.com/"><img alt="Open live demo" src="https://img.shields.io/badge/OPEN_LIVE_DEMO-087F70?style=for-the-badge&amp;logo=render&amp;logoColor=white"></a>
<a href="#gallery"><img alt="View screenshots" src="https://img.shields.io/badge/SCREENSHOTS-6842C2?style=for-the-badge&amp;logo=googlephotos&amp;logoColor=white"></a>
<a href="#start"><img alt="Quick start" src="https://img.shields.io/badge/QUICK_START-1464C0?style=for-the-badge&amp;logo=github&amp;logoColor=white"></a>

### 🛣️ A personal road diary for bike and car journeys

Record a bump, see where it happened and turn your ride into a shareable road report.

**📍 GPS tracking**　 ·　 **📱 Motion sensing**　 ·　 **🗺️ Route maps**　 ·　 **📊 Ride analytics**

</div>

<a name="gallery"></a>

## 📸 Inside GoverMate

<table>
<tr><td width="50%"><strong>🧭 Live Drive</strong></td><td width="50%"><strong>📊 Ride starts</strong></td></tr>
<tr><td valign="top"><a href="./drive.png"><img src="./drive.png" width="100%" alt="Demo bike route with three logged road impacts"></a></td><td valign="top"><a href="./analytics.png"><img src="./analytics.png" width="100%" alt="Dashboard with one completed ride, three impacts and 320 points"></a></td></tr>
<tr><td>Follow the route and mark a rough spot.</td><td>Compare severity, distance and impact points.</td></tr>
</table>

*Select either screenshot to enlarge it. The demo uses sample coordinates and a schematic map.*

## 🚦 Try your first ride

Imagine hitting three bumps on the way to college. After the ride, can you remember which one was the worst and where it happened? Try it in [the live demo](https://govermate.onrender.com/) without sharing your location.

1. 👤 **Create a test account.** Pick a username without spaces, such as **Sneha_Chakure**, and a unique test password of at least 10 characters.
2. 🏍️ **Add a bike.** Enter a model and an alias like **BLUE-01** instead of a real registration number.
3. 🗺️ **Choose Demo GPS.** Select a city, leave automatic bumps off and press **Start Ride**.
4. 🟡 **Mark three impacts.** Tap Small, Medium and Large once each. End the ride to see **320 points**.
5. 📄 **Review your report.** Save notes, print to PDF or export a CSV or JSON file. Check coordinates before sharing.

> [!WARNING]
> The free Render demo uses temporary storage. Accounts and rides can disappear when the service sleeps or restarts. Use sample data and export any reports you want to keep.

## ✨ What you can do

| Feature | How it works |
| --- | --- |
| 📍 **Real GPS** | Follow a route with browser location permission and a reliable position fix. |
| 📱 **Phone sensor** | Flag possible road impacts using a compatible device’s accelerometer. |
| 🗺️ **Live tracking map** | Filter recorded spots by vehicle type and impact severity. |
| 🚘 **Car display** | Switch to a full-screen dashboard with large controls and optional voice alerts. |
| 🌗 **Light and dark modes** | Choose the dashboard theme that suits your screen. |
| 📑 **Personal reports** | Reopen past rides, add notes or prepare an email draft. Photos are preview-only. |
| 🔐 **Separate profiles** | Keep each account’s ride history in its own SQLite database. |

### 🎯 How impact points work

| Vehicle | 🟡 Small | 🟠 Medium | 🔴 Large | One of each |
| :--- | ---: | ---: | ---: | ---: |
| 🏍️ Bike | 70 | 100 | 150 | **320 pts** |
| 🚗 Car | 100 | 150 | 200 | **450 pts** |

Points are fixed weights for comparing similar journeys. A longer trip can collect more points simply because it covers more distance. The dashboard includes both demo and GPS rides.

> [!NOTE]
> GoverMate is an independent prototype. A speed breaker or loose phone mount can trigger a sensor reading. Observations need review. Points have no cash value and the app does not submit government claims, issue fines or provide tax refunds.

## 🧰 Built with

<p align="center">
<img alt="HTML5" src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&amp;logo=html5&amp;logoColor=white">
<img alt="CSS" src="https://img.shields.io/badge/CSS-663399?style=for-the-badge&amp;logo=css&amp;logoColor=white">
<img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&amp;logo=javascript&amp;logoColor=171717">
<img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&amp;logo=python&amp;logoColor=white">
<img alt="SQLite" src="https://img.shields.io/badge/SQLite-075985?style=for-the-badge&amp;logo=sqlite&amp;logoColor=white">
<img alt="Leaflet" src="https://img.shields.io/badge/Leaflet-228B48?style=for-the-badge&amp;logo=leaflet&amp;logoColor=white">
<img alt="PWA" src="https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&amp;logo=pwa&amp;logoColor=white">
</p>

### ⚙️ From a bump to a report

~~~mermaid
flowchart TD
    A[Demo route] --> D[Ride dashboard]
    B[Device GPS and motion] --> D
    C[Manual observations] --> D
    D --> E[Python API]
    E --> F[(SQLite ride history)]
    F --> G[Reports and analytics]
    G --> H[PDF, CSV or JSON]
    classDef input fill:#DBEAFE,stroke:#2563EB,color:#172554
    classDef app fill:#CCFBF1,stroke:#0D9488,color:#134E4A
    classDef data fill:#EDE9FE,stroke:#7C3AED,color:#3B0764
    classDef output fill:#FEF3C7,stroke:#D97706,color:#78350F
    class A,B,C input
    class D,E app
    class F data
    class G,H output
~~~

<a name="start"></a>

## 🚀 Run locally

Install **Python 3.10+** with SQLite support. The server uses the standard library. No pip packages or frontend compilation are needed.

~~~bash
git clone https://github.com/snehaa08x/GoverMate.git
cd GoverMate
python render_start.py
~~~

Open **[http://127.0.0.1:8082](http://127.0.0.1:8082)**. On macOS or Linux, use *python3* if needed. Press **Ctrl+C** to stop the server.

> [!TIP]
> This repository places the browser files at the top level. The [Render launcher](./render_start.py) assembles them into the folders the app expects. It listens on all network interfaces, so use it on a trusted network. The original Windows launcher expects a separate public folder.

<details>
<summary><strong>📂 Explore the source files</strong></summary>

| Area | Files |
| --- | --- |
| Interface | [HTML](./index.html) · [CSS](./styles.css) |
| Ride controls and API calls | [app.js](./app.js) · [api.js](./api.js) |
| Sensors and demo routes | [sensors.js](./sensors.js) · [config.js](./config.js) |
| Maps and analytics | [map.js](./map.js) · [charts.js](./charts.js) |
| Reports and exports | [receipt.js](./receipt.js) |
| Accounts, scoring and storage | [server.py](./server.py) |
| Hosting | [render_start.py](./render_start.py) |
| PWA | [Manifest](./manifest.json) · [Service worker](./sw.js) |

</details>

<details>
<summary><strong>🧪 Run the backend tests</strong></summary>

~~~bash
python -B test_server.py
~~~

[The tests](./test_server.py) use temporary databases to check account separation, vehicle registration, invalid coordinates, GPS simulation restrictions, scoring, completed ride protection and report selection.

~~~text
bike 320 OK
car 450 OK
All regression checks passed
~~~

These checks do not measure real phone sensor accuracy.

</details>

<details>
<summary><strong>📡 GPS, privacy and troubleshooting</strong></summary>

- **No GPS fix?** Allow location access and try outdoors on a phone. The app waits up to 12 seconds for a location with reported accuracy of 60 metres or better.
- **Testing on mobile?** Use [the HTTPS site](https://govermate.onrender.com/) and keep the app in the foreground. The laptop’s loopback address will not work from a phone.
- **Grid instead of streets?** The app can show a schematic fallback when the map library is unavailable. Check connectivity and reload.
- **Unable to save?** The service worker caches interface files. Saving rides still requires the backend.
- **Protect your data.** Keep the private database directory out of Git. Database files are unencrypted. External tile requests can reveal your approximate viewing area. Review the [privacy notice](https://govermate.onrender.com/privacy.html).
- **Use while parked or as a passenger.** Manual vehicle selection does not connect to Bluetooth, OBD-II or Android Auto.

</details>

## 🌱 Roadmap

- [ ] 📡 Show location accuracy and explain GPS timeouts.
- [ ] 🧪 Test sensor thresholds across phone mounts and speed breakers.
- [ ] 🗺️ Group repeat observations at the same location.
- [ ] 📊 Separate demo rides from device GPS statistics.
- [ ] 🌐 Add Marathi and Hindi interfaces.
- [ ] 📲 Prepare persistent hosting and an Android test release.

## 🤝 Contribute

Found a bug? [Open an issue](https://github.com/snehaa08x/GoverMate/issues) with your browser, device, GPS mode and steps to reproduce it. Please remove personal details and exact locations from screenshots.

---

<div align="center">

### 👩‍💻 Built by [Sneha Chakure](https://github.com/snehaa08x)

**🇮🇳 GoverMate · v2.0**　|　[🟢 Live demo](https://govermate.onrender.com/)　|　[📸 Screenshots](#gallery)

Maps by [Leaflet](https://leafletjs.com/) with data from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

</div>
