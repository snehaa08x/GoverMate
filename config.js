/**
 * GoverMate Configuration — Single source of truth for exact INR fine rates,
 * Indian city GPS demo routes, and government road authorities.
 */

export const FINE_RATES = {
  bike: {
    label: "Bike / Two-Wheeler",
    shortLabel: "Bike",
    icon: "bike",
    small: 70,
    medium: 100,
    large: 150,
  },
  car: {
    label: "Car / Four-Wheeler",
    shortLabel: "Car",
    icon: "car",
    small: 100,
    medium: 150,
    large: 200,
  },
};

export const SEVERITY_META = {
  small: {
    label: "Small Pothole",
    hiLabel: "Chhota Gaddha",
    short: "S",
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.14)",
    gRange: [1.5, 2.2],
    depthDesc: "2–5 cm surface depression",
  },
  medium: {
    label: "Medium Pothole",
    hiLabel: "Medium Gaddha",
    short: "M",
    color: "#f97316",
    bg: "rgba(249, 115, 22, 0.16)",
    gRange: [2.3, 3.3],
    depthDesc: "5–12 cm asphalt break",
  },
  large: {
    label: "Large Pothole",
    hiLabel: "Bada Gaddha",
    short: "L",
    color: "#ef4444",
    bg: "rgba(239, 68, 68, 0.18)",
    gRange: [3.4, 4.9],
    depthDesc: ">12 cm deep crater / rim hazard",
  },
};

export const CLAIM_STAGES=[
  {key:"draft",label:"Report ready"},
  {key:"saved",label:"Saved locally"}
];

export const DEMO_ROUTES = {
  "New Delhi": {
    city: "New Delhi",
    state: "Delhi NCR",
    name: "Connaught Place → India Gate → ITO",
    center: [28.6225, 77.2245],
    roads: ["Outer Circle, Connaught Place", "Janpath Road Junction", "Sansad Marg Crossing", "Rajpath Approach", "India Gate C-Hexagon", "Tilak Marg Flyover", "ITO Vikas Marg Signal"],
    waypoints: [[28.6315, 77.2167], [28.6292, 77.2194], [28.6261, 77.2216], [28.6222, 77.2243], [28.6176, 77.2272], [28.6134, 77.2298], [28.6149, 77.2355], [28.6198, 77.2392], [28.6265, 77.2412]],
  },
  Mumbai: {
    city: "Mumbai",
    state: "Maharashtra",
    name: "Bandra West → Mahim → Worli Sea Face",
    center: [19.0365, 72.8285],
    roads: ["SV Road Bandra West", "Turner Road Signal", "Bandra Reclamation", "Mahim Causeway", "Dadar West Approach", "Worli Sea Face Connector", "Worli Promenade"],
    waypoints: [[19.0544, 72.8402], [19.0502, 72.8355], [19.0454, 72.8312], [19.0398, 72.8266], [19.0341, 72.8229], [19.0278, 72.8195], [19.0214, 72.8168], [19.0156, 72.8152]],
  },
  Ahmedabad: {
    city: "Ahmedabad",
    state: "Gujarat",
    name: "Navrangpura → Ashram Road → SG Highway",
    center: [23.0358, 72.5485],
    roads: ["CG Road Navrangpura", "Income Tax Circle", "Ashram Road Riverfront", "Usmanpura Cross Road", "Helmet Circle Drive-In", "SG Highway Pakwan"],
    waypoints: [[23.0384, 72.5665], [23.0402, 72.5582], [23.0369, 72.5488], [23.0332, 72.5396], [23.0298, 72.5305], [23.0372, 72.5125]],
  },
  Surat: {
    city: "Surat",
    state: "Gujarat",
    name: "Adajan → Athwa Gate → Ring Road",
    center: [21.1865, 72.8145],
    roads: ["LP Savani Road Adajan", "Cable Bridge Approach", "Athwa Lines Junction", "Majura Gate Circle", "Ring Road Textile Market"],
    waypoints: [[21.1965, 72.7905], [21.1904, 72.7998], [21.1838, 72.8112], [21.1795, 72.8225], [21.1846, 72.8334]],
  },
  Rajkot: {
    city: "Rajkot",
    state: "Gujarat",
    name: "Kalawad Rd → Race Course → 150ft Ring Rd",
    center: [22.2885, 70.7855],
    roads: ["Kalawad Road KKV Hall", "Indira Circle", "Race Course Ring Road", "Yagnik Road Crossing", "Trikon Baug Junction"],
    waypoints: [[22.2752, 70.7685], [22.2831, 70.7782], [22.2905, 70.7885], [22.2962, 70.7974], [22.2988, 70.8058]],
  },
  Vadodara: {
    city: "Vadodara",
    state: "Gujarat",
    name: "Alkapuri → Sayajigunj → Fatehgunj",
    center: [22.3125, 73.1785],
    roads: ["RC Dutt Road Alkapuri", "Jetalpur Bridge", "Kala Ghoda Circle", "Sayajigunj Station Rd", "Fatehgunj Main Circle"],
    waypoints: [[22.3095, 73.1642], [22.3088, 73.1735], [22.3116, 73.1824], [22.3168, 73.1892], [22.3232, 73.1916]],
  },
  Pune: {
    city: "Pune",
    state: "Maharashtra",
    name: "Kothrud → FC Road → Shivajinagar",
    center: [18.5165, 73.8355],
    roads: ["Paud Road Kothrud", "Karve Statue Signal", "Nal Stop Chowk", "Fergusson College Road", "Goodluck Chowk", "Shivajinagar Junction"],
    waypoints: [[18.5074, 73.8077], [18.5082, 73.8185], [18.5114, 73.8286], [18.5186, 73.8412], [18.5262, 73.8458], [18.5314, 73.8486]],
  },
  Nagpur: {
    city: "Nagpur",
    state: "Maharashtra",
    name: "Wardha Rd → Sitabuldi → Civil Lines",
    center: [21.1425, 79.0825],
    roads: ["Wardha Road Ajni Square", "Rahate Colony Signal", "Sitabuldi Main Road", "Variety Square", "Civil Lines GPO Road"],
    waypoints: [[21.1195, 79.0695], [21.1292, 79.0752], [21.1398, 79.0816], [21.1465, 79.0804], [21.1548, 79.0762]],
  },
  Bengaluru: {
    city: "Bengaluru",
    state: "Karnataka",
    name: "MG Road → Domlur → Indiranagar 100ft",
    center: [12.9742, 77.6245],
    roads: ["MG Road Metro Junction", "Trinity Circle", "Old Airport Road", "Domlur Flyover Ramp", "CMH Road Crossing", "Indiranagar 100 Feet Road"],
    waypoints: [[12.9756, 77.6066], [12.9739, 77.6132], [12.9722, 77.6204], [12.9689, 77.6278], [12.9652, 77.6348], [12.9718, 77.6401], [12.9784, 77.6408]],
  },
  Hyderabad: {
    city: "Hyderabad",
    state: "Telangana",
    name: "Banjara Hills → Panjagutta → Tank Bund",
    center: [17.4185, 78.4585],
    roads: ["Road No 12 Banjara Hills", "Panjagutta Crossroad", "Somajiguda Circle", "Khairatabad Flyover", "Necklace Road", "Tank Bund NTR Marg"],
    waypoints: [[17.4122, 78.4368], [17.4215, 78.4452], [17.4258, 78.4535], [17.4152, 78.4608], [17.4188, 78.4688], [17.4239, 78.4738]],
  },
  Chennai: {
    city: "Chennai",
    state: "Tamil Nadu",
    name: "T Nagar → Anna Salai → Marina Beach",
    center: [13.0525, 80.2585],
    roads: ["Pondy Bazaar T Nagar", "Teynampet Signal", "Anna Salai Mount Road", "LIC Junction", "Wallajah Road", "Kamarajar Salai Marina"],
    waypoints: [[13.0418, 80.2341], [13.0432, 80.2468], [13.0518, 80.2545], [13.0604, 80.2642], [13.0612, 80.2756], [13.0545, 80.2818]],
  },
  Kolkata: {
    city: "Kolkata",
    state: "West Bengal",
    name: "Park Street → Maidan → Esplanade",
    center: [22.5565, 88.3525],
    roads: ["Park Street Crossing", "JL Nehru Road Chowringhee", "Maidan Metro Stretch", "Esplanade Dharmatala", "BBD Bagh Approach"],
    waypoints: [[22.5512, 88.3592], [22.5535, 88.3518], [22.5592, 88.3504], [22.5656, 88.3518], [22.5712, 88.3492]],
  },
  Jaipur: {
    city: "Jaipur",
    state: "Rajasthan",
    name: "MI Road → Statue Circle → JLN Marg",
    center: [26.9065, 75.8055],
    roads: ["MI Road Panch Batti", "Statue Circle Roundabout", "Prithviraj Road", "Rambagh Circle", "JLN Marg SMS Hospital", "Tonk Road Junction"],
    waypoints: [[26.9162, 75.8012], [26.9121, 75.8034], [26.9078, 75.8049], [26.9022, 75.8075], [26.8965, 75.8104], [26.8914, 75.8132]],
  },
  Lucknow: {
    city: "Lucknow",
    state: "Uttar Pradesh",
    name: "Hazratganj → Lohia Path → Gomti Nagar",
    center: [26.8515, 80.9685],
    roads: ["Hazratganj Main Market", "Sikandarbagh Crossing", "1090 Chauraha", "Lohia Path Flyover", "Gomti Nagar Patrakarpuram"],
    waypoints: [[26.8467, 80.9462], [26.8512, 80.9554], [26.8535, 80.9685], [26.8562, 80.9845], [26.8554, 80.9988]],
  },
  Kanpur: {
    city: "Kanpur",
    state: "Uttar Pradesh",
    name: "Swaroop Nagar → Mall Road → Civil Lines",
    center: [26.4725, 80.3325],
    roads: ["Swaroop Nagar Main Rd", "Arya Nagar Chauraha", "Green Park Approach", "Civil Lines VIP Road", "Bada Chauraha Mall Road"],
    waypoints: [[26.4808, 80.3125], [26.4785, 80.3242], [26.4765, 80.3348], [26.4725, 80.3468], [26.4678, 80.3512]],
  },
  Indore: {
    city: "Indore",
    state: "Madhya Pradesh",
    name: "Vijay Nagar → Palasia → Rajwada",
    center: [22.7325, 75.8785],
    roads: ["Vijay Nagar Square", "AB Road Lig Crossing", "Old Palasia Junction", "MG Road Regal Square", "Rajwada Market Circle"],
    waypoints: [[22.7532, 75.8937], [22.7398, 75.8878], [22.7244, 75.8832], [22.7196, 75.8705], [22.7186, 75.8548]],
  },
  Bhopal: {
    city: "Bhopal",
    state: "Madhya Pradesh",
    name: "MP Nagar → Link Road → New Market",
    center: [23.2345, 77.4165],
    roads: ["MP Nagar Board Office", "DB Mall Crossing", "Link Road No 1", "TT Nagar New Market", "Roshanpura Square"],
    waypoints: [[23.2328, 77.4342], [23.2335, 77.4258], [23.2368, 77.4152], [23.2392, 77.4035], [23.2412, 77.3948]],
  },
  Patna: {
    city: "Patna",
    state: "Bihar",
    name: "Boring Road → Dakbunglow → Gandhi Maidan",
    center: [25.6145, 85.1305],
    roads: ["Boring Road Crossing", "Hartali More Bailey Rd", "Income Tax Golambar", "Dakbunglow Chauraha", "Gandhi Maidan West"],
    waypoints: [[25.6168, 85.1135], [25.6122, 85.1218], [25.6105, 85.1312], [25.6118, 85.1388], [25.6198, 85.1445]],
  },
  Chandigarh: {
    city: "Chandigarh",
    state: "Chandigarh / Punjab",
    name: "Sector 17 → Madhya Marg → Sukhna Lake",
    center: [30.7425, 76.7985],
    roads: ["Sector 17 Plaza Jan Marg", "Sector 16 Rose Garden", "Sector 9 Madhya Marg", "Rock Garden Turn", "Sukhna Lake Promenade"],
    waypoints: [[30.7398, 76.7827], [30.7462, 76.7852], [30.7518, 76.7938], [30.7495, 76.8075], [30.7422, 76.8185]],
  },
  Kochi: {
    city: "Kochi",
    state: "Kerala",
    name: "Marine Drive → MG Road → Edappally",
    center: [9.9885, 76.2925],
    roads: ["Marine Drive Shanmugham Rd", "MG Road Padma Junction", "Kaloor Stadium Link", "Palarivattom Signal", "Edappally Bypass"],
    waypoints: [[9.9742, 76.2768], [9.9765, 76.2835], [9.9922, 76.2935], [10.0052, 76.3038], [10.0262, 76.3088]],
  },
  Guwahati: {
    city: "Guwahati",
    state: "Assam",
    name: "GS Road → Ulubari → Brahmaputra Bank",
    center: [26.1715, 91.7585],
    roads: ["GS Road Dispur", "Bhangagarh Flyover", "Ulubari Chariali", "Paltan Bazaar Crossing", "MG Road Riverfront"],
    waypoints: [[26.1485, 91.7865], [26.1618, 91.7745], [26.1738, 91.7605], [26.1815, 91.7515], [26.1892, 91.7448]],
  },
  Bhubaneswar: {
    city: "Bhubaneswar",
    state: "Odisha",
    name: "Janpath → Jaydev Vihar → Khandagiri",
    center: [20.2815, 85.8145],
    roads: ["Master Canteen Janpath", "Vani Vihar Crossing", "Jaydev Vihar Square", "Nayapalli NH-16", "Khandagiri Junction"],
    waypoints: [[20.2682, 85.8428], [20.2865, 85.8422], [20.2988, 85.8245], [20.2852, 85.8058], [20.2588, 85.7812]],
  },
};

export function formatINR(amount) {
  const num = Number(amount || 0);
  return num.toLocaleString("en-IN",{maximumFractionDigits:0})+" pts";
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return iso;
  }
}

export function formatCoords(lat, lng) {
  if (lat == null || lng == null) return "—";
  return `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
}

export function getFineFor(vehicleType, severity) {
  return FINE_RATES[vehicleType]?.[severity] ?? 0;
}
