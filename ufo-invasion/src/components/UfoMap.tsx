import React, { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import { UFOController } from '../controllers/UFOController';
import { useUFOTelemetry } from '../hooks/useUFOTelemetry';

export const UfoMap: React.FC = () => {
  const viewerContainerRef = useRef<HTMLDivElement>(null);

  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number, lng: number } | null>(null);

  // State to pass to telemetry hook
  const [viewer, setViewer] = useState<Cesium.Viewer | null>(null);
  const [ufoEntity, setUfoEntity] = useState<Cesium.Entity | null>(null);

  // Hook into telemetry
  const telemetry = useUFOTelemetry(viewer, ufoEntity);

  const requestGeolocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      setUserLocation({ lat: 36.1069, lng: -112.1129 }); // Fallback to Grand Canyon
      setPermissionGranted(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
        setPermissionGranted(true);
      },
      (error) => {
        console.error("Error getting location", error);
        setUserLocation({ lat: 36.1069, lng: -112.1129 }); // Fallback
        setPermissionGranted(true);
      }
    );
  };

  useEffect(() => {
    if (!permissionGranted || !userLocation || !viewerContainerRef.current) return;

    const hasValidToken = import.meta.env.VITE_CESIUM_ION_TOKEN && import.meta.env.VITE_CESIUM_ION_TOKEN !== 'your_cesium_ion_api_key_here';

    // Initialize Cesium Viewer with fallbacks
    const viewerOptions: Cesium.Viewer.ConstructorOptions = {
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
      shouldAnimate: true,
      // Always use ArcGIS World Imagery for a reliable, free satellite view
      baseLayer: Cesium.ImageryLayer.fromProviderAsync(
        Cesium.ArcGisMapServerImageryProvider.fromUrl(
          'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
        )
      )
    };

    if (hasValidToken) {
      viewerOptions.terrain = Cesium.Terrain.fromWorldTerrain();
    }

    const v = new Cesium.Viewer(viewerContainerRef.current, viewerOptions);

    // Add a second layer for labels (City/Area names) on top of the satellite imagery
    // Use an async block to safely handle the loading and potential destruction of the viewer
    (async () => {
      try {
        const labelsProvider = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer'
        );
        const labelsLayer = new Cesium.ImageryLayer(labelsProvider);
        if (!v.isDestroyed()) {
          v.imageryLayers.add(labelsLayer);
        }
      } catch (err) {
        console.error("Failed to load map labels layer:", err);
      }
    })();

    // Spawn high up to avoid clipping into unrendered terrain
    const startPosition = Cesium.Cartesian3.fromDegrees(userLocation.lng, userLocation.lat, 2000.0);

    // 1. Create the base entity to attach to the map
    const entity = v.entities.add({
      id: 'player-ufo',
      model: {
        uri: '/models/ufo.glb', // Verify the path to your model
        minimumPixelSize: 12,
        scale: 0.5,
        maximumScale: 2000,
        runAnimations: true, // If the GLB has spinning rings, etc
      },
    });

    // 2. Initialize our specialized Controller logic
    const controller = new UFOController(v, entity, {
      speed: 25.0,
      turnSpeed: 0.08,
      altitude: 40.0,
      initialPosition: startPosition
    });

    // 3. Kickoff listeners and start the loop
    controller.mount();

    // 4. Fly the camera to their latitude and longitude with a 3000m zoom level
    v.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(userLocation.lng, userLocation.lat, 3000.0),
      duration: 3.0,
      complete: () => {
        // Force the camera to follow the UFO after the flyTo is complete
        v.trackedEntity = entity;
      }
    });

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
  }, [permissionGranted, userLocation]);

  if (permissionGranted === null) {
    return (
      <div className="flex items-center justify-center w-full h-full bg-slate-900">
        <div className="bg-slate-800 p-8 rounded-xl shadow-2xl text-center border border-slate-700 max-w-md">
          <h2 className="text-2xl font-bold text-white mb-4">Location Permission</h2>
          <p className="text-slate-300 mb-6">
            We need your location to spawn the UFO at your exact current coordinates on the globe!
          </p>
          <button
            onClick={requestGeolocation}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg transition-colors"
          >
            Grant Permission
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      <div ref={viewerContainerRef} className="absolute inset-0 w-full h-full" />
      <div className="absolute top-4 left-4 z-10 bg-black/50 text-white p-4 rounded-lg backdrop-blur-sm pointer-events-none min-w-[200px]">
        <h1 className="text-xl font-bold mb-2">UFO</h1>
        <p className="mb-4 text-gray-300 text-sm">
          W/S: Forward/Back | A/D: Turn | Q/E: Strafe | Space/Shift: Up/Down
        </p>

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
