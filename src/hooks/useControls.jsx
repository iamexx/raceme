import { useEffect, useRef, useState } from 'react';

// Maps key codes to control actions
const keyControlMap = [
  { name: 'forward', keys: ['KeyW', 'ArrowUp', 'w', 'W'] },
  { name: 'backward', keys: ['KeyS', 'ArrowDown', 's', 'S'] },
  { name: 'left', keys: ['KeyA', 'ArrowLeft', 'a', 'A'] },
  { name: 'right', keys: ['KeyD', 'ArrowRight', 'd', 'D'] },
  { name: 'brake', keys: ['Space', ' '] },
  { name: 'reset', keys: ['KeyR', 'r', 'R'] }, // Add reset key
  // Add other controls as needed (e.g., handbrake, boost)
];

export const useControls = () => {
  // Use state to force re-renders when controls change
  const [controlsActive, setControlsActive] = useState(false);

  const movement = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    brake: false,
    reset: false
  });

  useEffect(() => {
    console.log("Initializing game controls (WASD/Arrow keys)");

    const handleKeyDown = (e) => {
      // Prevent default behavior for game controls
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        e.preventDefault();
      }

      let controlActivated = false;

      keyControlMap.forEach((control) => {
        // Check both e.code (modern) and e.key (fallback)
        if (control.keys.includes(e.code) || control.keys.includes(e.key)) {
          if (!movement.current[control.name]) {
            console.log(`Control activated: ${control.name} (${e.code || e.key})`);
            controlActivated = true;
          }
          movement.current[control.name] = true;
        }
      });

      // Only update state if a control was newly activated
      if (controlActivated) {
        setControlsActive(prev => !prev); // Toggle to force update
      }
    };

    const handleKeyUp = (e) => {
      let controlDeactivated = false;

      keyControlMap.forEach((control) => {
        // Check both e.code (modern) and e.key (fallback)
        if (control.keys.includes(e.code) || control.keys.includes(e.key)) {
          if (movement.current[control.name]) {
            controlDeactivated = true;
          }
          movement.current[control.name] = false;
        }
      });

      // Only update state if a control was deactivated
      if (controlDeactivated) {
        setControlsActive(prev => !prev); // Toggle to force update
      }
    };

    // Add both keydown and keypress for better compatibility
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    // Cleanup function
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
      // Reset controls on unmount
      Object.keys(movement.current).forEach(key => movement.current[key] = false);
    };
  }, []); // Empty dependency array ensures this runs only once on mount

  // Return the ref's current value, which holds the control state
  return movement.current;
};