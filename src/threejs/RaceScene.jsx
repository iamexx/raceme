import React, { useRef, useState, useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Track from './Track';
import PlayerCar from './PlayerCar';
import RaceCamera from './RaceCamera';
import EnvironmentRenderer from './EnvironmentRenderer';
import Checkpoints from './Checkpoints';

// Helper function to optimize performance
const optimizeRendering = (renderer) => {
  if (!renderer) return;

  // Lower the pixel ratio for better performance
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

  // Enable power preference for performance
  renderer.powerPreference = "high-performance";

  // Add event listener for context loss
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    console.warn('WebGL context lost. Attempting to restore...');

    // Try to restore context after a short delay
    setTimeout(() => {
      try {
        renderer.forceContextRestore();
      } catch (e) {
        console.error('Failed to restore WebGL context:', e);
      }
    }, 1000);
  }, false);
};

const RaceScene = ({
  processedTrackPoints,
  buildingData,
  originCoords,
  trackType,
  colyseusRoom,
  onProgressUpdate,
  onSpeedUpdate
}) => {
  const playerRef = useRef();
  const [startPosition, setStartPosition] = useState([0, 1, 0]);

  // Get the Three.js renderer and optimize it
  const { gl } = useThree();

  // Apply optimizations when the component mounts
  useEffect(() => {
    optimizeRendering(gl);
  }, [gl]);

  // Calculate start position from the first track point and store track points globally
  useEffect(() => {
    if (processedTrackPoints && processedTrackPoints.length > 0) {
      // Get the first two points to determine direction
      const firstPoint = processedTrackPoints[0];
      const secondPoint = processedTrackPoints[1] || processedTrackPoints[0];

      // Calculate direction vector from first to second point
      const direction = new THREE.Vector3()
        .subVectors(
          new THREE.Vector3(secondPoint.x, secondPoint.y, secondPoint.z),
          new THREE.Vector3(firstPoint.x, firstPoint.y, firstPoint.z)
        )
        .normalize();

      // Move the start position back a bit from the first point
      // This gives the car some room before the track starts
      const startPos = new THREE.Vector3(firstPoint.x, firstPoint.y, firstPoint.z)
        .sub(direction.multiplyScalar(5)); // Back up 5 units

      // Set the start position with a more reasonable height to prevent falling
      // Lower the height from 3 to 1 unit above the track
      setStartPosition([startPos.x, startPos.y + 1, startPos.z]);

      // Store track points in window object for car reset functionality
      window.processedTrackPoints = processedTrackPoints;
    }

    // Cleanup function to remove global reference when component unmounts
    return () => {
      window.processedTrackPoints = null;
    };
  }, [processedTrackPoints]);

  // Handle player position updates for multiplayer sync
  const handlePositionUpdate = (position) => {
    if (colyseusRoom) {
      colyseusRoom.send('playerState', position);
    }

    // Calculate progress along the track for HUD
    if (processedTrackPoints && onProgressUpdate) {
      // Simple progress calculation - find closest point on track
      let minDist = Infinity;
      let closestPointIndex = 0;

      for (let i = 0; i < processedTrackPoints.length; i++) {
        const point = processedTrackPoints[i];
        const dist = Math.sqrt(
          Math.pow(point.x - position.x, 2) +
          Math.pow(point.z - position.z, 2)
        );

        if (dist < minDist) {
          minDist = dist;
          closestPointIndex = i;
        }
      }

      // Calculate progress as percentage along track
      const progress = closestPointIndex / (processedTrackPoints.length - 1);
      onProgressUpdate(progress);
    }
  };

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.6} /> {/* Brighter ambient light */}
      <directionalLight
        position={[50, 100, 50]}
        intensity={0.8}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <directionalLight
        position={[-50, 100, -50]}
        intensity={0.5}
        castShadow={false}
      />
      <hemisphereLight
        skyColor="#aaccff"
        groundColor="#553322"
        intensity={0.5}
      />

      {/* Track */}
      {processedTrackPoints && (
        <Track processedTrackPoints={processedTrackPoints} />
      )}

      {/* Environment (buildings, etc.) */}
      {buildingData && originCoords && processedTrackPoints && (
        <EnvironmentRenderer
          buildingData={buildingData}
          originCoords={originCoords}
          trackPoints={processedTrackPoints}
        />
      )}

      {/* Checkpoints */}
      {processedTrackPoints && (
        <Checkpoints
          trackPoints={processedTrackPoints}
          trackWidth={8}
          trackType={trackType}
        />
      )}

      {/* Player Car */}
      <PlayerCar
        ref={playerRef}
        position={startPosition}
        onPositionUpdate={handlePositionUpdate}
        onSpeedUpdate={onSpeedUpdate}
      />

      {/* Camera that follows the player */}
      <RaceCamera target={playerRef} />

      {/* Fog for depth perception */}
      <fog attach="fog" args={['#aaccff', 50, 500]} />
    </>
  );
};

export default RaceScene;
