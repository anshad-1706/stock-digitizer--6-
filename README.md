# Stock Digitizer 📦✨

An elegant, production-grade, and fully open-source web application designed to automate high-value physical stock digitization. **Stock Digitizer** bridges the gap between raw hardware catalog photography and master ERP/inventory databases by parsing QR identifiers, generating transparent studio-isolated web assets, and aligning matching inventory manifests smoothly.

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](https://opensource.org/licenses/MIT)
[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)]()
[![Platform](https://img.shields.io/badge/runtime-React_Vite-61dafb.svg)]()
[![Database](https://img.shields.io/badge/database-Firebase_Firestore-FFCA28.svg)]()

---

## 🚀 Key Features

*   **⚡ Studio-Grade Alpha Mask Isolation**: Built-in visual boundary and edge segmentation for removing backgrounds from stock item images, resulting in clean, transparent `.png` files suitable for e-commerce publishing.
*   **📊 Structured Ledger Alignment**: Upload and match custom stock CSV spreadsheets, aligning physical product photography immediately with existing product manifests.
*   **🔍 Physical Optical QR Scanning**: Scan, read, and cross-reference device specs or physical tags to eliminate duplicate SKUs or manual database keys.
*   **🔒 Secure Cloud Sync**: Complete Firebase Authentication and Firestore DB integration to save, manage, and retrieve active digitization batches.
*   **📦 Package & Export Hub**: Bundle isolated web photography into a beautifully structured ZIP file paired with a compiled, enriched CSV metadata sheet ready for Shopify, WooCommerce, or direct ERP ingestions.

---

## 🛠️ Technology Stack

*   **Frontend**: React 18 with Vite (TypeScript)
*   **Styling**: Tailwind CSS
*   **Animation**: `motion` layout and micro-transitions
*   **Icons**: Lucide React
*   **Data Archiving**: JSZip (for transparent PNG bundle packaging)
*   **Backend Integration**: Firebase SDK (Firestore, Auth, and Security Rules)

---

## 💻 Getting Started

### 📋 Prerequisites

*   **Node.js**: v18 or later
*   **npm**: v9 or later

### 🔧 Installation

Clone the repository and install the dependencies:

```bash
# Clone the repository
git clone https://github.com/your-username/stock-digitizer.git
cd stock-digitizer

# Install dependencies
npm install
```

### 🏃‍♂️ Running Local Development Server

To boot the Vite development server locally, run:

```bash
npm run dev
```

The web server will start on `http://localhost:3000` with hot-reloading support.

### 🏗️ Compiling for Production

To build a minimized, enterprise-ready static bundle:

```bash
npm run build
```

This compiles optimized assets directly into the `/dist` directory.

---

## 🔒 Configuration & Security

To configure the live Firestore Database synchronization, customize the Firebase settings in `firebase-applet-config.json` at the root directory:

```json
{
  "apiKey": "YOUR_FIREBASE_API_KEY",
  "authDomain": "YOUR_AUTH_DOMAIN",
  "projectId": "YOUR_PROJECT_ID",
  "storageBucket": "YOUR_STORAGE_BUCKET",
  "messagingSenderId": "YOUR_SENDER_ID",
  "appId": "YOUR_APP_ID"
}
```

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.
