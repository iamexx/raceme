import React, { useRef, forwardRef, useImperativeHandle } from 'react';
import { useFrame } from '@react-three/fiber';
import { useCompoundBody, useRaycastVehicle } from '@react-three/cannon'; 

// Car dimensions and configuration
const chassisWidth = 1.8;
const chassisHeight = 0.6;
const chassisLength = 4;
const mass = 150; // Car mass

const wheelRadius = 0.35;
const wheelHalfTrack = chassisWidth * 0.45;
const wheelAxisFront = chassisLength * 0.4;
const wheelAxisRear = -chassisLength * 0.4;
const wheelHeightOffset = -chassisHeight * 0.3;

// Helper component for individual wheels
function Wheel({ wheelRef, radius, leftSide }) {
  return (
    // Use a group to handle rotation easily
    <group ref={wheelRef} rotation={[0, leftSide ? Math.PI : 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}> 
        <cylinderGeometry args={[radius, radius, 0.2, 16]} />
        <meshStandardMaterial color="#333" />
      </mesh>
    </group>
  );
}

// Main PlayerCar component
const PlayerCar = forwardRef((props, ref) => {
    // Refs for visual elements
    const chassisVisualRef = useRef(); // Ref for the visual chassis mesh
    const wheelFLRef = useRef();
    const wheelFRRef = useRef();
    const wheelRLRef = useRef();
    const wheelRRRef = useRef();
    const wheelRefs = [wheelFLRef, wheelFRRef, wheelRLRef, wheelRRRef];

    // --- Physics Setup --- 
    // Chassis Body (using Compound Body for potential extensions later)
    const [chassisBodyRef, chassisApi] = useCompoundBody(() => ({
        mass: mass,
        position: props.position || [0, 1, 0],
        shapes: [
            { type: 'Box', position: [0, 0, 0], args: [chassisWidth, chassisHeight, chassisLength] }
        ],
        // Adjust damping for stability
        linearDamping: 0.3,
        angularDamping: 0.5,
        allowSleep: false, // Keep car awake
        collisionFilterGroup: 2, // Car is group 2
        collisionFilterMask: 1,  // Collides with group 1 (track)
    }), useRef());

    // Wheel Info configuration
    const wheelInfo = {
        radius: wheelRadius,
        directionLocal: [0, -1, 0], // Downwards force
        suspensionStiffness: 30,
        suspensionRestLength: 0.3,
        maxSuspensionForce: 100000, // Prevent clipping through floor
        maxSuspensionTravel: 0.3,
        dampingRelaxation: 2.3,
        dampingCompression: 4.4,
        axleLocal: [-1, 0, 0], // Wheel rotation axis
        chassisConnectionPointLocal: [1, 0, 1], // Will be overridden per wheel
        useCustomSlidingRotationalSpeed: true,
        customSlidingRotationalSpeed: -30,
        frictionSlip: 2, // Adjust grip
    };

    // Create wheelInfos array for useRaycastVehicle
    const wheelInfos = [
        // Front Left
        { ...wheelInfo, isFrontWheel: true, chassisConnectionPointLocal: [-wheelHalfTrack, wheelHeightOffset, wheelAxisFront] },
        // Front Right
        { ...wheelInfo, isFrontWheel: true, chassisConnectionPointLocal: [ wheelHalfTrack, wheelHeightOffset, wheelAxisFront] },
        // Rear Left
        { ...wheelInfo, isFrontWheel: false, chassisConnectionPointLocal: [-wheelHalfTrack, wheelHeightOffset, wheelAxisRear] },
        // Rear Right
        { ...wheelInfo, isFrontWheel: false, chassisConnectionPointLocal: [ wheelHalfTrack, wheelHeightOffset, wheelAxisRear] },
    ];

    // --- Log wheelInfos before useRaycastVehicle --- 
    console.log("[PlayerCar] wheelInfos being passed to useRaycastVehicle:", JSON.stringify(wheelInfos, null, 2));

    // --- Raycast Vehicle Hook --- 
    const [vehicleRef, vehicleApi] = useRaycastVehicle(() => {
        // Log the chassisBodyRef *inside* the factory function
        console.log("[PlayerCar useRaycastVehicle factory] chassisBodyRef.current:", chassisBodyRef.current);
        
        // Ensure the ref is actually valid before returning config
        if (!chassisBodyRef.current) {
            // Keep the warning, but still return the config with the (currently null) ref.
            // Cannon might handle the ref becoming available later, or it might crash here.
            console.warn("[PlayerCar useRaycastVehicle factory] chassisBodyRef.current is nullish when factory is called.");
            // Returning null/minimal config didn't prevent crash reliably, 
            // let's try passing the ref even if potentially nullish initially.
        }
        
        // Return the full config, linking the actual chassis body ref
        return {
            chassisBody: chassisBodyRef, // Restore the actual ref link
            wheels: wheelRefs,          // Refs to the visual wheel groups
            wheelInfos: wheelInfos,     // Configuration for each wheel
            indexForwardAxis: 2,        // Z-axis is forward
            indexRightAxis: 0,          // X-axis is right
            indexUpAxis: 1,             // Y-axis is up
        };
    }, useRef()); // The main ref for the vehicle composite object

    // --- Expose Vehicle API --- 
    // Expose the actual vehicleApi to the parent component (App.jsx -> RaceController.jsx)
    useImperativeHandle(ref, () => vehicleApi); // Restore original

    // --- Update Visuals --- 
    useFrame(() => {
        // Update visual chassis position/rotation from physics body
        if (chassisBodyRef.current && chassisVisualRef.current) {
            // The RaycastVehicle updates the chassisBodyRef's position/rotation.
            // We copy that to the visual mesh.
            chassisVisualRef.current.position.copy(chassisBodyRef.current.position);
            chassisVisualRef.current.quaternion.copy(chassisBodyRef.current.quaternion);
        }
        
        // Check if vehicleApi and wheelInfos are ready before updating wheels
        if (vehicleApi && vehicleApi.wheelInfos && vehicleApi.wheelInfos.length === wheelRefs.length) { // Check length match
             // Update wheel visuals
             for (let i = 0; i < vehicleApi.wheelInfos.length; i++) { // Now safe to access .length
                 vehicleApi.updateWheelTransform(i);
                 // Get the world transform from the physics engine
                 const transform = vehicleApi.wheelInfos[i].worldTransform;
                 const wheel = wheelRefs[i].current;
                 if (wheel) {
                     wheel.position.copy(transform.position);
                     wheel.quaternion.copy(transform.quaternion);
                 }
             }
        } else {
            // Optional: Log a warning if things aren't ready yet
            // console.warn("[PlayerCar useFrame] vehicleApi or wheelInfos not ready yet.");
        }
    });

    // --- Render Visuals --- 
    return (
        // When useRaycastVehicle is disabled, the main physics body is the chassisBodyRef.
        // We need a visual group that follows the chassisBodyRef physics.
        // The chassisVisualRef mesh itself will be positioned/rotated in useFrame.
        <group ref={vehicleRef}> {/* Restore vehicleRef usage */}
            {/* Chassis Visual Mesh */}
            <mesh ref={chassisVisualRef} castShadow>
                <boxGeometry args={[chassisWidth, chassisHeight, chassisLength]} /> 
                <meshStandardMaterial color="red" /> 
            </mesh>

            {/* Wheels Visual Meshes - Still render them, they just won't be driven by physics */}
            <Wheel wheelRef={wheelFLRef} radius={wheelRadius} leftSide={true} />
            <Wheel wheelRef={wheelFRRef} radius={wheelRadius} leftSide={false} />
            <Wheel wheelRef={wheelRLRef} radius={wheelRadius} leftSide={true} />
            <Wheel wheelRef={wheelRRRef} radius={wheelRadius} leftSide={false} />
        </group>
    );
});

PlayerCar.displayName = 'PlayerCar';

export default PlayerCar;
