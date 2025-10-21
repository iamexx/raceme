import * as THREE from 'three';

let animationFrameId = null;
let physicsWorld = null;
let playerCar = null;
let controls = null; // Keyboard controls handler/state
let renderer = null;
let scene = null;
let camera = null;
let orbitControls = null; // Keep orbit controls for debugging/fallback

const gameLoop = () => {
    animationFrameId = requestAnimationFrame(gameLoop);

    const fixedTimeStep = 1 / 60; // Target 60 FPS for physics
    const maxSubSteps = 3; // Max physics steps per render frame

    // 1. Update Controls State (read from the controls object/hook)
    //    Example: const { forward, backward, left, right } = controls.get();

    // 2. Update Physics
    if (physicsWorld && playerCar && controls) {
        // Get current control states
        const { forward, backward, left, right } = controls; // Assuming controls is the state object

        // Apply forces/steering based on controls
        // Placeholder values - adjust force and steering strength
        const engineForce = 1500;
        const steeringClamp = 0.5;
        const steeringIncrement = 0.04;

        // Acceleration/Deceleration
        if (forward) {
            playerCar.applyEngineForce(-engineForce, 2); // Apply force to front wheels
            playerCar.applyEngineForce(-engineForce, 3);
        } else if (backward) {
            playerCar.applyEngineForce(engineForce / 2, 2); // Less force in reverse
            playerCar.applyEngineForce(engineForce / 2, 3);
        } else {
            playerCar.applyEngineForce(0, 2);
            playerCar.applyEngineForce(0, 3);
        }

        // Steering
        let steerValue = playerCar.wheelInfos[0].steering;
        if (left) {
            steerValue = Math.min(steerValue + steeringIncrement, steeringClamp);
        } else if (right) {
            steerValue = Math.max(steerValue - steeringIncrement, -steeringClamp);
        } else {
            // Gradually return steering to center if no input
            if (steerValue > 0) {
                steerValue = Math.max(steerValue - steeringIncrement, 0);
            } else if (steerValue < 0) {
                steerValue = Math.min(steerValue + steeringIncrement, 0);
            }
        }
        playerCar.setSteeringValue(steerValue, 0); // Apply steering to front-left wheel
        playerCar.setSteeringValue(steerValue, 1); // Apply steering to front-right wheel

        // Step the physics world
        physicsWorld.step(fixedTimeStep, undefined, maxSubSteps);

        // Update Three.js visuals from physics bodies
        if (playerCar.visualBody && playerCar.chassisBody) {
            playerCar.visualBody.position.copy(playerCar.chassisBody.position);
            playerCar.visualBody.quaternion.copy(playerCar.chassisBody.quaternion);
            // TODO: Update wheel visuals (position/rotation) based on playerCar.wheelInfos
        }
        // Update other networked cars here later
    }

    // 3. Update Camera
    if (camera && playerCar && playerCar.visualBody) {
        updateChaseCamera(camera, playerCar.visualBody); // Use the chase camera
    } else if (orbitControls) {
        orbitControls.update(); // Fallback or debug camera
    }

    // 4. Render
    if (renderer && scene && camera) {
        renderer.render(scene, camera);
    }
};

export const startRaceLoop = (config) => {
    if (animationFrameId) {
        console.warn("Race loop already running.");
        return;
    }
    console.log("Starting race loop with config:", config);
    physicsWorld = config.physicsWorld;
    playerCar = config.playerCar;
    controls = config.controls; // Expecting the keyboard state object here
    renderer = config.renderer;
    scene = config.scene;
    camera = config.camera;
    orbitControls = config.orbitControls; // Keep orbitControls reference if needed

    // Ensure car visuals align with physics initially
    if (playerCar && playerCar.visualBody && playerCar.chassisBody) {
        playerCar.visualBody.position.copy(playerCar.chassisBody.position);
        playerCar.visualBody.quaternion.copy(playerCar.chassisBody.quaternion);
    }

    gameLoop(); // Start the loop
};

export const stopRaceLoop = () => {
    if (animationFrameId) {
        console.log("Stopping race loop...");
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
    // Clear references to avoid memory leaks
    physicsWorld = null;
    playerCar = null;
    controls = null;
    renderer = null;
    scene = null;
    camera = null;
    orbitControls = null;
};

// Basic Chase Camera Logic (Needs refinement for smoothness)
const updateChaseCamera = (camera, carVisualBody) => {
    const offset = new THREE.Vector3(0, 4, 10); // Distance behind and above the car
    const lookAtOffset = new THREE.Vector3(0, 2, -10); // Point slightly in front of the car

    // Calculate camera position
    const cameraPosition = offset.clone();
    cameraPosition.applyQuaternion(carVisualBody.quaternion); // Rotate offset by car's rotation
    cameraPosition.add(carVisualBody.position); // Add car's position

    // Calculate look-at target
    const lookAtTarget = lookAtOffset.clone();
    lookAtTarget.applyQuaternion(carVisualBody.quaternion);
    lookAtTarget.add(carVisualBody.position);

    // TODO: Add smoothing (e.g., using lerp)
    camera.position.copy(cameraPosition);
    camera.lookAt(lookAtTarget);
}; 