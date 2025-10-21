import { useRef, useMemo } from 'react';
import * as CANNON from 'cannon-es';
import * as THREE from 'three';

// Hook to calculate wheel positions and generate infos/refs
export const useWheels = (chassisRef, wheelOptions) => {
  // Define chassis dimensions used for positioning wheels
  // TODO: Consider passing these as props if they vary significantly
  const chassisWidth = 1.2;
  const chassisHeight = 0.8; 
  const chassisDepth = 2.5;

  // Calculate wheel positions relative to chassis center
  // These calculations were previously in PlayerCar's useEffect
  const wheelOffsetFront = chassisDepth * 0.4;
  const wheelOffsetBack = chassisDepth * 0.35;
  const wheelOffsetWidth = chassisWidth * 0.45;
  const wheelOffsetY = -chassisHeight * 0.1; // Slightly below chassis center Y

  // Define wheelInfos using useMemo to prevent recalculation unless options change
  const wheelInfos = useMemo(() => [
    // Front Left
    {
      ...wheelOptions,
      isFrontWheel: true, // Mark as front wheel
      chassisConnectionPointLocal: new CANNON.Vec3(-wheelOffsetWidth, wheelOffsetY, wheelOffsetFront)
    },
    // Front Right
    {
      ...wheelOptions,
      isFrontWheel: true, // Mark as front wheel
      chassisConnectionPointLocal: new CANNON.Vec3(wheelOffsetWidth, wheelOffsetY, wheelOffsetFront)
    },
    // Back Left
    {
      ...wheelOptions,
      isFrontWheel: false, // Mark as rear wheel
      chassisConnectionPointLocal: new CANNON.Vec3(-wheelOffsetWidth, wheelOffsetY, -wheelOffsetBack)
    },
    // Back Right
    {
      ...wheelOptions,
      isFrontWheel: false, // Mark as rear wheel
      chassisConnectionPointLocal: new CANNON.Vec3(wheelOffsetWidth, wheelOffsetY, -wheelOffsetBack)
    }
  ], [wheelOptions]); // Recalculate only if wheelOptions change

  // Create refs for the visual wheel meshes
  // The number of refs must match the number of wheelInfos
  const wheels = useMemo(() => [
    useRef(), // FL
    useRef(), // FR
    useRef(), // BL
    useRef()  // BR
  ], []);

  return [wheels, wheelInfos];
}; 