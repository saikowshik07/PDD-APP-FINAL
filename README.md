# SignVision AI — Final Year Engineering PDD Project Demo

> **Project Title:** SignVision AI — A Deep Learning Based Two-Way Sign Language Translator Using Computer Vision

SignVision AI is an accessibility-first, hardware-free sign language translation platform that operates on both web and mobile environments. It translates sign language gestures into text/synthesized voice outputs, and transforms typed or spoken text back into animations of skeletal hand gestures.

This folder contains a fully working, presentation-ready dashboard designed specifically for your final year engineering PDD project. It is equipped with a **Faculty Presentation Mode** that simulates neural hand joints tracking and real-time computer vision inference offline, ensuring zero presentation hiccups.

---

## 🚀 How to Run the Application

Since modern browsers enforce strict CORS policies, loading local ES6 script dependencies can fail when opening HTML files via `file://` (double-clicking the file). 
To bypass this and run the application with **full camera/voice capability**, open the folder in a web browser using one of the following methods:

### Method 1: Double-Click index.html (Direct Browser Run)
* **Double-click** the file [index.html](file:///c:/Users/USER/Desktop/PDD/index.html) to open it directly in Chrome, Edge, or Firefox.
* *Note: Speech-to-Text and Camera permissions may require an HTTP context in some Chrome security policies. If microphone or camera prompts do not appear, use Method 2.*

### Method 2: Serve via VS Code Live Server (Recommended)
1. Open the workspace folder `c:\Users\USER\Desktop\PDD` in VS Code.
2. Install the **Live Server** extension.
3. Click the **Go Live** button at the bottom right of the editor.
4. The page will load instantly at `http://127.0.0.1:5500/index.html` with all camera and microphone features active.

---

## 🎯 Faculty Presentation Mode Guidelines

At the bottom right of the screen is the **FACULTY DEMO CONTROL** overlay. Click to expand it:
1. **Trigger Gesture Simulation:** Clicking any button (e.g. `Sign: Hello`, `Sign: Emergency`, etc.) triggers a simulated camera detection loop. It draws neon joints and bones onto the camera canvas, updates the transcription, and reads the text out loud using browser voice synthesis.
2. **Offline Simulation Metrics:** You can simulate model latency adjustments and review accuracy rating metrics.
3. **Unlock Achievements:** Instantly awards XP points and unlocks daily streaks and streaks master badges to demonstrate the gamified module transitions.

---

## 📁 Workspace Directory Structure

* [index.html](file:///c:/Users/USER/Desktop/PDD/index.html) — Core Single-Page Application interface.
* [styles/main.css](file:///c:/Users/USER/Desktop/PDD/styles/main.css) — Design systems, neon themes, glassmorphism templates, animations, accessibility profiles.
* [js/script.js](file:///c:/Users/USER/Desktop/PDD/js/script.js) — Master application controllers, SVG kinematic interpolations, routing, mic capture buffers, and SOS alerts.
* [database/schema.sql](file:///c:/Users/USER/Desktop/PDD/database/schema.sql) — PostgreSQL/Supabase database schemas and Firestore NoSQL outlines.
* [backend/server.js](file:///c:/Users/USER/Desktop/PDD/backend/server.js) — REST API structure built using Express.js.
* [backend/ai_service.py](file:///c:/Users/USER/Desktop/PDD/backend/ai_service.py) — Computer Vision pipeline framework using OpenCV and Keras models.

---

## 📐 System Architecture

Below is the structured data flow diagram of the SignVision AI platform:

```mermaid
flowchart TB
    subgraph User Device (Browser Client)
        Cam[Webcam Video Stream] --> Canvas[SVG Joint Overlay]
        Mic[Microphone Audio Speech] --> API_Speech[Web Speech Recognition API]
        Canvas --> JS_App[Core Script Module Router]
        API_Speech --> JS_App
    end

    subgraph REST API Backend
        JS_App -->|REST Queries| NodeServer[Express.js Middleware API]
        NodeServer -->|SQL Queries| DB[(Supabase/PostgreSQL Database)]
    end

    subgraph Deep Learning Pipeline
        Cam -->|Capture Frames| PyAI[Python OpenCV MediaPipe Service]
        PyAI -->|Extract 21 Keypoints| Model[TensorFlow/Keras LSTM Classifier]
        Model -->|Prediction Vector| JS_App
    end
    
    JS_App -->|Synthesize Voice| TTS[SpeechSynthesis TTS Voice]
    JS_App -->|Animate Bones| SVG[SVG Skeletal Avatar Kinematics]
```

---

## ⚙️ Engineering Specifications

* **Front-End:** Vanilla HTML5, CSS3, ES6 JS (No compiled builds to ensure high-performance execution).
* **AI Pipelines:** MediaPipe Hands (coordinates mapping) + TensorFlow.js sequence matching.
* **Accessibility Standards:** WCAG 2.1 compliance (includes custom large typography scale and high contrast accessibility templates).
* **Speech Pipelines:** Web Speech Recognition API (Speech-to-Text) + SpeechSynthesis Voice Engine (Text-to-Speech).
