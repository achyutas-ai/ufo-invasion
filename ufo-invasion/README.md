# 🛸 UFO Invasion (Racer)

![UFO Racer Screenshot](public/screenshot.png)
A highly responsive, browser-based 3D flight simulator built with **React**, **CesiumJS**, and **TypeScript**. Pilot a high-speed UFO across a realistic 3D representation of Earth, complete with accurate satellite imagery, dynamic physics, and real-time telemetry.

## ✨ Features

- **Custom Flight Physics:** Experience "floaty" anti-gravity mechanics with custom acceleration, drag, and dynamic pitch/roll calculations based on velocity.
- **Real-World Geography:** Powered by CesiumJS, featuring ArcGIS World Imagery and high-resolution terrain mapping.
- **Geographic Labels:** Seamless integration of city, village, and border names over the satellite maps.
- **Dynamic Particle Systems:** Engine thruster flames that react dynamically to your current flight speed.
- **Live Telemetry Dashboard:** Real-time HUD displaying your speed (km/h) and True/Radar altitude.

## 🎮 Controls

The UFO utilizes a "Fly-Where-You-Look" camera-relative movement system. 

*   **Mouse (Click & Drag):** Rotate the camera to choose your heading.
*   **`W` / `S`**: Thrust Forward / Reverse
*   **`A` / `D`**: Turn Left / Right
*   **`Q` / `E`**: Strafe Left / Right
*   **`Spacebar`**: Ascend (Increase Altitude)
*   **`Shift`**: Descend (Decrease Altitude)

## 🛠️ Tech Stack

- **Framework:** [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- **3D Engine:** [CesiumJS](https://cesium.com/platform/cesiumjs/) (`vite-plugin-cesium`)
- **Language:** TypeScript
- **Styling:** Tailwind CSS

## 🚀 Getting Started

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### Installation

1. Clone the repository and navigate to the directory:
   ```bash
   cd ufo-invasion
   ```

2. Install the project dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to `http://localhost:5173` (or the port specified in your terminal). Click "Grant Permission" to spawn the UFO at your current geographic location!

## 📂 Project Structure

*   `src/components/UfoMap.tsx`: The main React component that initializes the Cesium Viewer, loads the map layers, and mounts the 3D entity.
*   `src/controllers/UFOController.ts`: The core physics engine handling keyboard inputs, coordinate math, velocity vectors, and particle effects.
*   `src/hooks/useUFOTelemetry.ts`: A custom React hook that calculates speed and altitude every frame to drive the HUD.

## 📝 License

This project is licensed under the MIT License.
