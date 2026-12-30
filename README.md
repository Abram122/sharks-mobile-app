# Sharks Group — Mobile App

> Internal mobile application for Sharks Group photography operations in Hurghada, Red Sea, Egypt.

[![Expo](https://img.shields.io/badge/Expo-SDK_54-000020?logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React_Native-0.81.5-61dafb?logo=react)](https://reactnative.dev)
[![iOS](https://img.shields.io/badge/iOS-Supported-000000?logo=apple)](https://apps.apple.com)
[![Android](https://img.shields.io/badge/Android-Supported-34A853?logo=android)](https://play.google.com)
[![Version](https://img.shields.io/badge/Version-4.1.0-blue)](./package.json)

This README is the **handoff guide for deploying Sharks Group to the Apple App Store** (and maintaining Android / OTA builds).

---

## 1. Quick Reference — App Identifiers & Configuration

| Field | Value | Source |
|---|---|---|
| **App Name** | `Sharks Group` | `app.json` |
| **Expo Slug** | `sharks-photographer` | `app.json` |
| **iOS Bundle Identifier** | `com.sharkssystem.photographer` | `app.json` |
| **Android Package Name** | `com.sharkssystem.photographer` | `app.json` |
| **App Version** | `4.1.0` | `app.json` / `package.json` |
| **EAS Runtime Version** | `3.0.0` | `app.json` |
| **URL Scheme** | `sharks` | `app.json` |
| **EAS Project ID** | `9a4a627e-df22-4334-9c8a-146ba26d4f54` | `app.json` |
| **EAS Updates URL** | `https://u.expo.dev/9a4a627e-df22-4334-9c8a-146ba26d4f54` | `app.json` |
| **Orientation** | Portrait only | `app.json` |
| **iPad / Tablet Support** | Disabled (`supportsTablet: false`) — iPhone only | `app.json` |
| **UI Style** | Light | `app.json` |
| **New Architecture** | Enabled (`newArchEnabled: true`) | `app.json` |
| **Primary UI Language** | Arabic (RTL labels throughout the app) | Screens |
| **Backend API Base URL** | `https://api.sharksgroup.cloud/api` | `eas.json` / `.env` |
| **Backend Images Base URL** | `https://api.sharksgroup.cloud/images` | `eas.json` / `.env` |
| **Support Email** | `sharks.group.redsea@gmail.com` | — |

---

## 2. Overview & User Roles

The Sharks Group mobile app is an internal operations tool used by staff to manage photography trips, customer tickets, deliveries, and gallery access:

- **Photographers** — view daily trip assignments, submit updates, view tasks, history, and company rules.
- **Delivery Coordinators** — manage photo deliveries, attach compressed proof-of-delivery photos (via camera or photo library), and update delivery status.
- **Admins / Super Admins** — full operational control including ticket creation/editing, trip management, gallery access toggles, and admin tasks.
- **Kiosk Mode** — fixed reception devices (e.g., hotel reception tablets/phones) operating with a server-issued, revocable device token.

---

## 3. Core Features

| Feature | Description |
|---|---|
| **Secure Login** | Email + password login (`/admin/login`) with JWT access tokens and silent refresh tokens stored locally |
| **Role-Based Navigation** | Different tab bars and screens for Photographer, Delivery, and Super Admin roles |
| **Tickets & Trips** | Create, edit, search, filter, and manage customer tickets and daily trips |
| **Deliveries & Photo Proof** | Capture or pick proof-of-delivery photos (`expo-image-picker`), compress and upload sequentially to avoid 413 payload errors |
| **Gallery Access Control** | Toggle customer gallery access with explicit target state and confirmation dialog |
| **Kiosk Mode** | Device-bound session using a server-issued `deviceToken` |
| **Offline-First Sync** | Local caching and background sync queue when connectivity is restored |
| **Push Notifications** | Trip assignment alerts and silent background sync notifications via Expo Push Notifications (APNs on iOS, FCM on Android) |
| **Bluetooth Thermal Printing** | Direct BLE connection to thermal printers (`react-native-ble-plx`) with Arabic CP864 encoding support and QR codes |
| **OTA Updates** | Over-the-air JS/asset updates via `expo-updates` and EAS channels (`preview`, `production`) |

---

## 4. Tech Stack

- **Framework:** [Expo](https://expo.dev) SDK `~54.0.33` / React Native `0.81.5` / React `19.1.0`
- **Routing:** `expo-router` `~6.0.23` (file-based routing)
- **State:** React Context API (`AuthContext`, `ThemeContext`, `FontSizeContext`)
- **Networking:** `axios` `^1.16.1` + native `fetch` (for `FormData` photo uploads)
- **Storage:** `expo-secure-store` `~15.0.8`, `@react-native-async-storage/async-storage` `^2.2.0`
- **Media:** `expo-image-picker` `~17.0.11`, `react-native-view-shot` `4.0.3`
- **Notifications:** `expo-notifications` `^0.32.17` (Expo Push / APNs on iOS, FCM on Android)
- **Background Tasks:** `expo-background-fetch` `~14.0.9`, `expo-background-task` `~1.0.10`, `expo-task-manager` `~14.0.9`
- **Bluetooth Printing:** `react-native-ble-plx` `^3.5.1`, `react-native-qrcode-svg` `^6.3.21`
- **Updates & Builds:** `expo-updates` `~29.0.19`, EAS Build & EAS Submit

---

## 5. Prerequisites & Environment Variables

### Tools Needed
- Node.js >= 18
- npm
- EAS CLI: `npm install -g eas-cli`
- **No macOS required** if building in the cloud via EAS Build (macOS + Xcode only needed for local iOS simulator/builds).

### Required Accounts & Access
1. **Apple Developer Program** membership (organization or individual account).
2. **App Store Connect** access with permission to create apps and upload builds.
3. **Expo / EAS account** with access to project ID `9a4a627e-df22-4334-9c8a-146ba26d4f54` (or update `extra.eas.projectId` and `updates.url` in `app.json` if transferring ownership).

### Environment Variables
Public env vars are already set in `eas.json` for all build profiles (`development`, `preview`, `production`):

```env
EXPO_PUBLIC_API_URL=https://api.sharksgroup.cloud/api
EXPO_PUBLIC_API_IMG=https://api.sharksgroup.cloud/images
```

> These are also present in the local `.env` file for development.

---

## 6. Local Development

```bash
git clone https://github.com/Abram122/sharks-mobile-app.git
cd sharks-mobile-app
npm install

# Start Expo dev server
npm start

# Run locally on simulators/emulators
npm run ios       # macOS only
npm run android   # Android Studio / connected device
```

---

## 7. iOS App Store Deployment Guide (Step-by-Step)

### Step 1: Confirm `eas.json` Submit Configuration
`eas.json` currently has an empty `submit.production` block:

```json
"submit": {
  "production": {}
}
```

You can either let `eas submit` prompt you interactively, or populate it with your App Store Connect values:

```json
"submit": {
  "production": {
    "ios": {
      "appleId": "YOUR_APPLE_ID_EMAIL",
      "ascAppId": "YOUR_APP_STORE_CONNECT_APP_ID",
      "appleTeamId": "YOUR_APPLE_TEAM_ID"
    }
  }
}
```

### Step 2: Create the App Record in App Store Connect
1. Go to [App Store Connect](https://appstoreconnect.apple.com) → **My Apps** → **+** → **New App**.
2. Platform: **iOS**
3. Name: **Sharks Group**
4. Primary Language: **Arabic** (or English — note the UI is primarily Arabic)
5. Bundle ID: **`com.sharkssystem.photographer`** (register it in Apple Developer Certificates, Identifiers & Profiles first if not already created, or let EAS create it during `eas build`).
6. SKU: e.g. `sharks-group-ios`

### Step 3: Build the Production iOS Binary (`.ipa`) with EAS
```bash
eas login
eas build --platform ios --profile production
```

During the first build, EAS CLI will guide you through:
- Signing in to your Apple Developer account
- Generating/reusing the **iOS Distribution Certificate** and **Provisioning Profile**
- Setting up the **APNs Push Notification Key** (needed for `expo-notifications` on iOS)

> Tip: To auto-increment the iOS `buildNumber` cleanly across uploads, run builds sequentially or add `"autoIncrement": true` to the `production` profile in `eas.json`.

### Step 4: Submit to TestFlight / App Store Connect
```bash
eas submit --platform ios --profile production
```

Or combine build + submit in one command:
```bash
eas build --platform ios --profile production --auto-submit
```

After processing (~10–30 min in App Store Connect), the build will appear under **TestFlight** for internal testing before submitting for App Review.

### Step 5: Push Over-the-Air (OTA) Updates (JS-only changes)
For JS/UI/asset changes that do **not** modify native dependencies or `app.json` native config:

```bash
eas update --channel production --message "Describe the change"
```

> **Important:** `runtimeVersion` is currently `"3.0.0"`. Only publish OTA updates to builds sharing the same `runtimeVersion`. Bump `runtimeVersion` whenever native packages or plugins change, then ship a new App Store build.

### Android Build (for reference)
```bash
npm run build:android
# runs: eas build --platform android --profile preview
```

---

## 8. Pre-Submission Checklist & App Store Gotchas

Check every item below before submitting to Apple App Review:

- [ ] **App Icon Alpha Channel (`assets/icon.png`):** The icon is `1024x1024`, pixel format `Format32bppArgb`. Apple rejects icons that contain **transparent pixels** or an alpha channel. Flatten `assets/icon.png` to RGB (no transparency) before final submission if validation flags it.
- [ ] **Public Privacy Policy URL:** App Store Connect requires a publicly accessible HTTPS URL for the privacy policy. Host an updated version of [`privacy-policy.html`](./privacy-policy.html) (making sure it mentions **camera & photo library usage for proof-of-delivery photos**).
- [ ] **Distribution Model Decision:** Because this is an **internal staff app** (no public self-signup), consider whether to ship via:
  - **Public App Store** (must pass strict review; reviewer needs a working demo account), or
  - **Unlisted App Distribution** (recommended if staff install via link without appearing in public search), or
  - **Custom App via Apple Business Manager** (best for pure internal company distribution).
- [ ] **App Review Demo Account:** Provide a valid test email & password in App Store Connect **App Review Information → Sign-in required**. Do **not** commit real credentials to this repo.
- [ ] **App Review Notes:** Briefly explain:
  - The app is an internal operations tool for Sharks Group photographers and delivery staff.
  - How to log in with the provided demo account.
  - **Bluetooth thermal printing** requires physical hardware and is optional for reviewing core screens.
  - **Camera & Photo Library** are used solely by delivery staff to upload proof-of-delivery photos.
- [ ] **Support URL & Marketing URL:** Provide a working HTTPS URL (e.g., `https://sharksgroup.cloud`) and support email (`sharks.group.redsea@gmail.com`).
- [ ] **Screenshots:** Upload **iPhone** screenshots only (`supportsTablet: false`, so iPad screenshots are not required). Required sizes typically include 6.7"/6.9" display screenshots.
- [ ] **Export Compliance (`ITSAppUsesNonExemptEncryption`):** Standard HTTPS/TLS only — answer **No** to non-exempt encryption in App Store Connect (or add `"ITSAppUsesNonExemptEncryption": false` under `ios.infoPlist` in `app.json` to skip the prompt on every upload).
- [ ] **Account Deletion (Guideline 5.1.1(v)):** Because the app does not allow in-app account creation (accounts are provisioned by admins), explain in App Review Notes that employee accounts are managed centrally by company admins and deleted upon request.

---

## 9. iOS Permissions, Background Modes & Privacy Manifest

Already configured in [`app.json`](./app.json):

### `Info.plist` Usage Descriptions

| Key | Purpose |
|---|---|
| `NSBluetoothAlwaysUsageDescription` | Used to connect to thermal printers via Bluetooth |
| `NSLocationWhenInUseUsageDescription` | Required for Bluetooth printer discovery on this device |
| `NSCameraUsageDescription` | Used by delivery staff to take proof-of-delivery photos of delivered items |
| `NSPhotoLibraryUsageDescription` | Used by delivery staff to attach proof-of-delivery photos of delivered items |

### `UIBackgroundModes`
- `fetch` — background sync
- `remote-notification` — push notifications

### Privacy Manifest (`NSPrivacyAccessedAPITypes`)
Configured via `expo-build-properties`:
- `NSPrivacyAccessedAPICategoryUserDefaults` — Reason: `CA92.1`
- `NSPrivacyAccessedAPICategoryFileTimestamp` — Reason: `C617.1`

### App Privacy (App Store Connect Questionnaire)

| Data Category | Collected? | Linked to User? | Used for Tracking? | Notes |
|---|---|---|---|---|
| **Email Address** | Yes | Yes | No | Login & account identity |
| **User ID / Role / Device ID** | Yes | Yes | No | Auth, Kiosk mode, push delivery |
| **Photos** | Yes (Delivery role) | Yes | No | Proof-of-delivery photos uploaded by staff |
| **Push Notification Token** | Yes | Yes | No | Operational trip alerts & sync notifications |
| **Operational Data** | Yes | Yes | No | Tickets, trips, deliveries, gallery status |
| **Contacts / Microphone / Precise GPS** | No | — | No | Location permission is declared only for BLE discovery |
| **Advertising / Third-Party Tracking** | No | — | No | No ads, no tracking, no data sold |

Third-party services used: **Expo (EAS Build / Updates / Push)**, **Apple APNs** (iOS push), **Firebase Cloud Messaging** (Android push), **Dropbox** (server-side media backup), **WhatsApp Business API** (server-side customer notifications).

---

## 10. Project Structure

```text
sharks-mobile-app/
├── app/                         # Expo Router screens
│   ├── (tabs)/                  # Tab navigator screens (index, deliveries, gallery-access, history, rules, tasks)
│   ├── admin-tasks/             # Admin-only task screens
│   ├── situation/               # Trip management screens (add-trip, manage-trips)
│   ├── tickets/                 # Ticket management screens (add, manage, [id]/edit)
│   ├── _layout.js               # Root layout
│   ├── login.js                 # Login screen
│   └── printer-test.js          # BLE thermal printer test screen
├── src/
│   ├── components/              # Reusable UI components & modals
│   ├── context/                 # AuthContext, ThemeContext, FontSizeContext
│   ├── services/                # API client, auth, notifications, BLE printer, offline sync & cache
│   ├── theme/                   # Design tokens, font scaling, responsive helpers
│   └── utils/                   # Date/time and serial utilities
├── assets/                      # Icons, splash screen, logos
├── scripts/                     # Asset helper scripts
├── app.json                     # Expo & native iOS/Android configuration
├── eas.json                     # EAS Build & Submit profiles
├── package.json                 # Dependencies & scripts
├── privacy-policy.html          # Local privacy policy HTML (host publicly for App Store)
└── README.md                    # This guide
```

---

## 11. Kiosk Mode

Kiosk Mode allows a dedicated reception device to maintain a persistent, device-bound session:
- Enabled by a Super Admin from the Admin Portal.
- Stores a server-issued `deviceToken` and `deviceId` in local storage.
- Automatically exchanges the device token for a fresh JWT session on launch.
- Can be revoked remotely by an Admin at any time.

---

## 12. Privacy Policy & Contact

- **Local file:** [`privacy-policy.html`](./privacy-policy.html) *(note: verify/update the Camera & Photo Library section before hosting publicly for App Store Connect).*
- **Contact:** `sharks.group.redsea@gmail.com`
- **Website:** [sharksgroup.cloud](https://sharksgroup.cloud)

---

## License

Proprietary — All rights reserved by Sharks Group, Hurghada, Egypt.
&copy; 2026 Sharks Group.