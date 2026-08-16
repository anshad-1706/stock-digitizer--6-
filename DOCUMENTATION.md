# Stock Digitizer — Technical & User Documentation 📦✨

Welcome to **Stock Digitizer**, an advanced, open-source web application designed to bridge the gap between heavy physical inventory audits and modern digital catalog schemas. This document details how to set up, operate, and optimize the application, along with specific guidelines on how to photograph and upload your images for seamless automated background removal and OCR barcode/QR detection.

---

## 🔒 1. Authentication & System Roles

Stock Digitizer supports secure real-time authentication powered by **Firebase Auth** with role-based access gates.

### Available Login Methods:
1. **Email & Password Authentication**: Setup real usernames or emails. Form fields include automatic secure validation for robust production passwords.
2. **Dynamic Mobile SMS Verification (OTP)**: Enter your mobile number starting with `+` and country code. The system triggers Google Recaptcha verification to dispatch standard SMS codes. For iframe sandbox previews, use the **🧪 Sandbox Test OTP Bypass** option with PIN code `777777`.
3. **Google Identity Federated Login**: Safe popup-based cloud federated identity, automatically storing your profile configurations on database handshakes.

### System Access Profiles & Security Gates:
To access the centralized inventory ledger, users must verify their role clearances via a secure passcode gate.
*   **System Administrator (Admin)**: Select and configure global properties and mapping rules. 
    *   *Access PIN (Dev Test)*: `admin123`
*   **Stock Auditor (Operator)**: Process batches, run cameras, remove backgrounds, and build ZIP.
    *   *Access PIN (Dev Test)*: `operator123`

---

## 📸 2. Image Capture & Upload Guidelines

To achieve master-level optical scanning (QR/Barcode) and perfect studio-grade visual outline extraction (transparent PNG backgrounds), follow these target photography principles.

### How to Upload Your Image
There are three simple ways to load images into the Stock Digitizer pipeline:
1. **Drag-and-Drop Zones**: Drag image file(s) (`.png`, `.jpg`, `.jpeg`, or `.webp`) from your local file browser directly onto the active upload dashed target area in the **Step 2: Upload Specimen** view.
2. **File Explorer Upload**: Click inside the upload box to trigger your operating system's native file picker. Select the image you intend to digitize.
3. **Live Webcam/Device Camera**: If your device has an integrated camera or a high-definition webcam connected, click **Capture with Device Camera** to snap real-time pictures of assets immediately on your auditing workbench.

---

### What Your Image Needs to Contain (Visual Specifications)

To let the automated system isolate the product and extract metadata without manual intervention, make sure your photos adhere to the following specifications:

```
+-------------------------------------------------------------+
|                                                             |
|   [ HIGH CONTRAST NEUTRAL BACKGROUND ]                      |
|                                                             |
|              +--------------------------+                   |
|              |                          |                   |
|              |      [ PRODUCT ]         |                   |
|              |        (Center)          |                   |
|              |                          |                   |
|              +--------------------------+                   |
|                                                             |
|       +--------------+                                      |
|       | [ PHYSICAL ] |                                      |
|       | [ QR CODE  ] | <-- Placed inside frame,             |
|       | [   TAG    ] |     flat and readable                |
|       +--------------+                                      |
|                                                             |
+-------------------------------------------------------------+
```

#### 1. A Readable Physical QR Code Tag (Metadata Anchor)
*   **Purpose**: The scanning pipeline reads QR codes embedded inside the image to match the physical item with your imported CSV master list (e.g. matching `PRODUCT ID`).
*   **Placement**: Adhere or place a physical printed barcode or QR code label directly in the camera frame—preferably flat, next to the product or attached to its packaging envelope/tag.
*   **Quality**: Keep the QR tag unbent, clean, and in focus. Angles should be as close to flat-on (perpendicular to the camera) as possible.

#### 2. HighContrast, Neutral Background (Studio Isolation)
*   **Purpose**: The background removal engine uses edge differentiation to strip backgrounds.
*   **Background Style**: Position the subject against a solid, contrasting, non-reflective background (for dark jewelry/gems, use a clean white or light gray background; for light-colored objects, use a solid dark mat).
*   **Shadow Management**: Shoot in soft, bright, diffused lighting. Harsh spot-flashes create extreme shadows, which can fool edge-detection filters and lead to cropped outlines.

#### 3. Single Object Focus (Subject Clutter-Free)
*   **Purpose**: Avoid confusing the AI edge locator and the matching algorithm.
*   **Details**: Keep secondary tools, hands, fingers, mounting pins, or excessive paperwork out of the viewport. The frame should contain exactly **one product** and its corresponding **one QR metadata tag**.

---

## 🛠️ 3. Master Digitization Flow (Step-by-Step)

The application organizes digitization into four highly structured, intuitive stages:

### Step 1: Import CSV Inventory Master Ledger
Upload your active inventory list CSV database. 
*   **CSV Specifications**: Should contain product rows including headers like `PRODUCT ID` (essential for physical QR matching), `NAME`, `CATEGORY`, `SPECIFICATION` (or metal spec/karats), and `STOCK` status.
*   **Column Alignment**: If your headers use custom names, configure them in **Settings (Customize Mapping Sheets)** to ensure variables link properly.

### Step 2: Upload Physical Item (Image Input)
Snap or load your product photography following the **Capture Guidelines** above.
*   Once uploaded, the live processor feeds the image into our dual recognition threads:
    *   **Optical QR Scanner**: Scans coordinates for readable barcodes/QRs.
    *   **Alpha Outline Isolation**: Builds contrast mask maps.

### Step 3: Studio Isolation & Intelligent Matching
Review the parsed output:
*   The system extracts `PRODUCT ID` (e.g., "LP-982") from the scanned QR tag.
*   It looks up "LP-982" in your CSV ledger to find matching rows.
*   Adjust isolated transparent borders using manual override thresholds if necessary to clean up edges.

### Step 4: Export Bundled Packaging
Compile your completed session items:
*   Generates a unified **ZIP Package** containing high-definition, studio-isolated transparent `.png` files named after their genuine Product ID.
*   Creates an enriched, clean `synchronized_catalog.csv` file mapping the asset names directly to product details.
*   Compatible with direct Shopify, Salesforce, or Custom ERP ingestion sheets.

---

## 🔍 4. Troubleshooting & Open Source Support

*   **Failed QR Code Detection**: Ensure the QR tag is flat, not warped by reflections, and represents at least 15% of the total image size. Increase ambient lighting.
*   **Fuzzy Isolated Outlines**: Adjust the contrast threshold slider in the settings to sharpen edge filtering, or retake the picture against a more flat-colored backdrop.
*   **MIT Open Source License**: Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files to deal in the Software without restriction.
