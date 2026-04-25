import { useState, useEffect, useRef } from 'react';
import * as Cesium from 'cesium';

export const useUFOTelemetry = (viewer: Cesium.Viewer | null, ufoEntity: Cesium.Entity | null) => {
  const [telemetry, setTelemetry] = useState({
    speed: 0,
    altitude: 0,
    distanceToGround: 0
  });

  const lastPositionRef = useRef<Cesium.Cartesian3 | null>(null);
  const lastTimeRef = useRef<Cesium.JulianDate | null>(null);

  useEffect(() => {
    if (!viewer || !ufoEntity || !ufoEntity.position) return;

    // Use a relatively low frequency for React state updates to avoid React overhead on 60fps
    let lastUpdate = performance.now();

    const tickListener = (clock: Cesium.Clock) => {
      const now = performance.now();
      if (now - lastUpdate < 100) return; // limit to ~10 updates per second for React
      lastUpdate = now;

      const currentTime = clock.currentTime;
      const position = ufoEntity.position?.getValue(currentTime);

      if (!position) return;

      const carto = Cesium.Cartographic.fromCartesian(position);
      const altitude = carto.height;

      // The prompt specifically asks to use scene.sampleHeight.
      // We will try scene.sampleHeight first, and fallback to globe.getHeight for terrain.
      let groundHeight = 0;
      try {
        const sampledHeight = viewer.scene.sampleHeight(carto);
        if (sampledHeight !== undefined) {
          groundHeight = sampledHeight;
        } else {
          groundHeight = viewer.scene.globe.getHeight(carto) || 0;
        }
      } catch (e) {
        groundHeight = viewer.scene.globe.getHeight(carto) || 0;
      }

      const distanceToGround = altitude - groundHeight;

      let speed = 0;
      if (lastPositionRef.current && lastTimeRef.current) {
        const distance = Cesium.Cartesian3.distance(lastPositionRef.current, position);
        const timeDiff = Math.abs(Cesium.JulianDate.secondsDifference(currentTime, lastTimeRef.current));
        
        if (timeDiff > 0) {
          speed = distance / timeDiff; // m/s
        }
      }

      setTelemetry({
        speed: Math.max(0, speed),
        altitude: altitude,
        distanceToGround: distanceToGround
      });

      lastPositionRef.current = Cesium.Cartesian3.clone(position);
      lastTimeRef.current = Cesium.JulianDate.clone(currentTime);
    };

    const removeListener = viewer.clock.onTick.addEventListener(tickListener);

    return () => {
      removeListener();
    };
  }, [viewer, ufoEntity]);

  return telemetry;
};
