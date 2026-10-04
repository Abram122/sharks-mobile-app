# Sharks Group — Mobile App

> Internal mobile application for Sharks Group photography operations in Hurghada, Red Sea, Egypt.

[![Expo](https://img.shields.io/badge/Expo-SDK_54-000020?logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React_Native-0.76-61dafb?logo=react)](https://reactnative.dev)
[![Android](https://img.shields.io/badge/Android-Supported-34A853?logo=android)](https://play.google.com)
[![iOS](https://img.shields.io/badge/iOS-Supported-000000?logo=apple)](https://apps.apple.com)
[![Version](https://img.shields.io/badge/Version-3.1.1-blue)](./package.json)

---

## Overview

The Sharks Group mobile app (`com.sharkssystem.photographer`) is an internal tool used by:

- **Photographers** — manage trips, view assignments, and submit daily logs
- **Delivery Coordinators** — manage photo deliveries and customer orders
- **Admins / Super Admins** — full operational control including ticket management, trip creation, and user management

The app supports **offline-first** operations with automatic sync, **Kiosk Mode** for fixed reception devices, and direct **Bluetooth thermal printer** integration for on-site ticket printing.

---

## Features

| Feature | Description |
|---|---|
| **Secure Login** | Email + password authentication with role-based access control |
| **Kiosk Mode** | Permanent device sessions for reception tablets (auto-auth via device token) |
| **Offline Sync** | Actions queued locally and synced when connectivity is restored |
| **Push Notifications** | Trip assignments and alerts via Firebase Cloud Messaging |
| **Bluetooth Printing** | Direct connection to thermal printers via BLE |
| **OTA Updates** | Automatic over-the-air updates via Expo EAS |
| **Multi-role Support** | Photographer, Delivery, Admin, Super Admin role-specific views |

---

## Tech Stack

- **Framework:** [Expo](https://expo.dev) SDK 54 (React Native 0.76)
- **Routing:** Expo Router (file-based)
- **State:** React Context API
- **Storage:** Expo SecureStore (tokens), AsyncStorage (offline cache)
- **Notifications:** Expo Notifications + Firebase Cloud Messaging
- **Printing:** `react-native-ble-plx` (Bluetooth Low Energy)
- **Updates:** Expo EAS (Over-The-Air)
- **Backend:** Node.js REST API (`sharksgroup.cloud`)

---

## Getting Started

### Prerequisites

- Node.js >= 18
- Expo CLI (`npm install -g expo-cli`)
- Android Studio (for Android emulator) or a physical Android/iOS device

### Installation

```bash
git clone https://github.com/Abram122/sharks-mobile-app.git
cd sharks-mobile-app
npm install
```

### Environment

Create a `.env` file (ask the project admin for the values):

```env
EXPO_PUBLIC_API_URL=https://api.sharksgroup.cloud
```

### Run (Development)

```bash
npm start          # Expo dev server
npm run android    # Android emulator
npm run ios        # iOS simulator (macOS only)
```

### Build (Production)

```bash
npm run build:android   # EAS build for Android
```

---

## Project Structure

```
sharks-mobile-app/
+-- app/                    # Expo Router screens
¦   +-- (tabs)/             # Tab navigator screens
¦   +-- tickets/            # Ticket management screens
¦   +-- situation/          # Trip management screens
¦   +-- admin-tasks/        # Admin-only screens
¦   +-- login.js            # Login screen
¦   +-- _layout.js          # Root layout
+-- src/
¦   +-- components/         # Reusable UI components
¦   +-- context/            # React Context (Auth, Theme, FontSize)
¦   +-- services/           # API, auth, notifications, printing, sync
¦   +-- theme/              # Design tokens, responsive utilities
¦   +-- utils/              # Date, serial, and other utilities
+-- assets/                 # Icons, splash, logos
+-- app.json                # Expo configuration
+-- privacy-policy.html     # App privacy policy (see below)
```

---

## Kiosk Mode

Kiosk Mode allows a device (e.g., hotel reception tablet) to operate with a permanent, device-bound session without requiring manual login on each restart.

- Enabled by a Super Admin from the Admin Portal
- Uses a server-issued **device token** stored in SecureStore
- Automatically exchanges the token for a fresh JWT session on app launch
- Can be revoked remotely by an Admin at any time

---

## Privacy Policy

The Sharks Group app collects and processes minimal personal data required for its internal operational functions.

**[View Privacy Policy](./privacy-policy.html)**

### Key Points

| Category | Details |
|---|---|
| **Data Collected** | Email, role, device ID, push token, trip/ticket data |
| **Permissions Used** | Bluetooth (printing), Location (BLE discovery), Notifications, Background Fetch |
| **Data Not Collected** | Camera, gallery photos, microphone, contacts, GPS location |
| **Third-Party Services** | Firebase (notifications), Expo (OTA updates), Dropbox (server-side media backup), WhatsApp Business API (customer alerts) |
| **Data Sales** | We never sell, rent, or trade user data |
| **Contact** | sharks.group.redsea@gmail.com |

---

## Contributing

This is an internal application. All changes must be reviewed and approved by the Sharks Group development team before merging.

---

## License

Proprietary — All rights reserved by Sharks Group, Hurghada, Egypt.  
&copy; 2026 Sharks Group. [sharksgroup.cloud](https://sharksgroup.cloud)
