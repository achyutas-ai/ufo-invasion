import React, { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import { UFOController } from '../controllers/UFOController';
import { useUFOTelemetry } from '../hooks/useUFOTelemetry';

export const UFOViewer: React.FC = () => {
  const viewerContainerRef = useRef<HTMLDivElement>(null);

  // State to pass to telemetry hook
  const [viewer, setViewer] = useState<Cesium.Viewer | null>(null);
  const [ufoEntity, setUfoEntity] = useState<Cesium.Entity | null>(null);

  // Hook into telemetry
  const telemetry = useUFOTelemetry(viewer, ufoEntity);

  useEffect(() => {
    if (!viewerContainerRef.current) return;

    // Initialize Cesium Viewer
    const v = new Cesium.Viewer(viewerContainerRef.current, {
      terrain: Cesium.Terrain.fromWorldTerrain(),
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      sceneModePicker: false,
      selectionIndicator: false,
      timeline: false,
      navigationHelpButton: false,
      navigationInstructionsInitiallyVisible: false,
    });

    // 1. Create the base entity to attach to the map
    const entity = v.entities.add({
      id: 'player-ufo',
      model: {
        uri: '/models/ufo.glb', // Verify the path to your model
        minimumPixelSize: 64,
        maximumScale: 20000,
        runAnimations: true, // If the GLB has spinning rings, etc
      },
    });

    // 2. Initialize our specialized Controller logic
    const controller = new UFOController(v, entity, {
      speed: 25.0,
      turnSpeed: 0.08,
      altitude: 40.0,
      // Default to coordinates above the Grand Canyon for testing terrain clamping
      initialPosition: Cesium.Cartesian3.fromDegrees(-112.1129, 36.1069, 40.0)
    });

    // 3. Kickoff listeners and start the loop
    controller.mount();

    // 4. Force the camera to follow the UFO
    v.trackedEntity = entity;

    // Update state for hooks
    setViewer(v);
    setUfoEntity(entity);

    return () => {
      // Unbind inputs & the game loop tick to prevent memory leaks on component unmount
      controller.unmount();
      v.entities.remove(entity);
      v.destroy();
      setViewer(null);
      setUfoEntity(null);
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      <div ref={viewerContainerRef} className="absolute inset-0 w-full h-full" />
      <div className="absolute top-4 left-4 z-10 bg-black/50 text-white p-4 rounded-lg backdrop-blur-sm pointer-events-none min-w-[200px]">
        <h1 className="text-xl font-bold mb-2">UFO</h1>
        <p className="mb-4 text-gray-300 text-sm">Use W/A/S/D to fly, Space/Shift to change altitude</p>

        {/* Telemetry Dashboard */}
        <div className="flex flex-col gap-2 font-mono text-sm border-t border-white/20 pt-2">
          <div className="flex justify-between">
            <span className="text-gray-400">SPEED:</span>
            <span className="font-bold text-green-400">{(telemetry.speed * 3.6).toFixed(1)} km/h</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">ALT (MSL):</span>
            <span className="font-bold text-blue-400">{telemetry.altitude.toFixed(1)} m</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">RADAR ALT:</span>
            <span className="font-bold text-orange-400">{telemetry.distanceToGround.toFixed(1)} m</span>
          </div>
        </div>
      </div>
    </div>
  );
};
