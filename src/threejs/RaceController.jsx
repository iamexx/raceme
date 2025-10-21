import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Constants for car controls (tune these values)
const ENGINE_FORCE = 1500;
const STEERING_INCREMENT = 0.04;
const STEERING_CLAMP = 0.5;
const BRAKE_FORCE = 100; // Add brake force constant

// Constants for camera (tune these values)
const CAMERA_OFFSET = new THREE.Vector3(0, 4, 10); // Distance behind and above
const LOOK_AT_OFFSET = new THREE.Vector3(0, 2, -10); // Point in front of the car
const CAMERA_LERP_FACTOR = 0.08; // Smoothing factor for position (lower = smoother)
const CAMERA_QUATERNION_SLERP_FACTOR = 0.08; // Smoothing factor for rotation

function RaceController({ playerCarRef, controls }) {
  const cameraTargetPosition = useRef(new THREE.Vector3()).current;
  const cameraTargetQuaternion = useRef(new THREE.Quaternion()).current;
  const currentCameraPosition = useRef(new THREE.Vector3()).current;
  const currentCameraQuaternion = useRef(new THREE.Quaternion()).current;

  useFrame((state, delta) => {
    const { camera } = state; // Get camera from R3F state
    const vehicleApi = playerCarRef.current; // Access the vehicle API from the ref

    // Ensure the car physics API is ready
    if (!vehicleApi || !vehicleApi.chassisBody) {
        // console.warn("[RaceController] Vehicle API or chassisBody not ready.");
      return; 
    }

    // --- 1. Update Vehicle Physics based on Controls ---
    const { forward, backward, left, right, brake } = controls; // Assuming brake might be added later

    // Acceleration/Deceleration
    // Apply force to rear wheels (indices 2, 3) assuming typical RWD for arcade feel
    if (forward) {
      vehicleApi.applyEngineForce(-ENGINE_FORCE, 2);
      vehicleApi.applyEngineForce(-ENGINE_FORCE, 3);
    } else if (backward) {
      vehicleApi.applyEngineForce(ENGINE_FORCE / 2, 2); // Less force in reverse
      vehicleApi.applyEngineForce(ENGINE_FORCE / 2, 3);
    } else {
      vehicleApi.applyEngineForce(0, 2);
      vehicleApi.applyEngineForce(0, 3);
    }

    // Steering (Apply to front wheels: indices 0, 1)
    let steerValue = vehicleApi.wheelInfos[0].steering; // Get current steering
    if (left) {
      steerValue = Math.min(steerValue + STEERING_INCREMENT, STEERING_CLAMP);
    } else if (right) {
      steerValue = Math.max(steerValue - STEERING_INCREMENT, -STEERING_CLAMP);
    } else {
      // Gradually return steering to center
      if (steerValue > 0) {
        steerValue = Math.max(steerValue - STEERING_INCREMENT, 0);
      } else if (steerValue < 0) {
        steerValue = Math.min(steerValue + STEERING_INCREMENT, 0);
      }
    }
    vehicleApi.setSteeringValue(steerValue, 0);
    vehicleApi.setSteeringValue(steerValue, 1);
    
    // Braking (Apply to all wheels if brake control is active)
    // Example: if (brake) { ... vehicleApi.setBrake(BRAKE_FORCE, wheelIndex); ... }
    // else { ... vehicleApi.setBrake(0, wheelIndex); ... }
    // Need to add 'brake' to useKeyboardControls if implementing
    vehicleApi.setBrake(0, 0); // Ensure brakes are off if no brake control yet
    vehicleApi.setBrake(0, 1);
    vehicleApi.setBrake(0, 2);
    vehicleApi.setBrake(0, 3);

    // Note: We DO NOT call physicsWorld.step() here. R3C does it automatically.

    // --- 2. Update Camera Position and Rotation ---
    const carChassis = vehicleApi.chassisBody;

    // Calculate target camera position based on car's position and rotation
    cameraTargetPosition.copy(CAMERA_OFFSET);
    cameraTargetPosition.applyQuaternion(carChassis.quaternion); // Rotate offset vector
    cameraTargetPosition.add(carChassis.position); // Add car's world position

    // Calculate target look-at point
    const lookAtTarget = LOOK_AT_OFFSET.clone();
    lookAtTarget.applyQuaternion(carChassis.quaternion);
    lookAtTarget.add(carChassis.position);

    // Calculate target camera orientation
    // Use Matrix4.lookAt to determine the target quaternion
    const tempMatrix = new THREE.Matrix4();
    tempMatrix.lookAt(cameraTargetPosition, lookAtTarget, camera.up); // Use camera's up vector
    cameraTargetQuaternion.setFromRotationMatrix(tempMatrix);

    // Smoothly interpolate current camera position and quaternion towards targets
    // Store current values if this is the first frame camera is being controlled
    if (currentCameraPosition.lengthSq() === 0) { // Quick check if initialized
        currentCameraPosition.copy(camera.position);
        currentCameraQuaternion.copy(camera.quaternion);
    }
    
    // Apply lerp/slerp for smooth camera movement
    currentCameraPosition.lerp(cameraTargetPosition, CAMERA_LERP_FACTOR);
    currentCameraQuaternion.slerp(cameraTargetQuaternion, CAMERA_QUATERNION_SLERP_FACTOR);

    // Update the actual camera
    camera.position.copy(currentCameraPosition);
    camera.quaternion.copy(currentCameraQuaternion);

  });

  // This component doesn't render anything itself
  return null;
}

export default RaceController; 