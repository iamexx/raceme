import { useState, useEffect } from 'react';

const useKeyboardControls = () => {
  const [controls, setControls] = useState({
    forward: false,
    backward: false,
    left: false,
    right: false,
    // Add more keys if needed (brake, boost, etc.)
  });

  useEffect(() => {
    const handleKeyDown = (event) => {
      // Ignore keys if input fields are focused
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;

      switch (event.key.toLowerCase()) {
        case 'w': case 'arrowup': setControls((prev) => ({ ...prev, forward: true })); break;
        case 's': case 'arrowdown': setControls((prev) => ({ ...prev, backward: true })); break;
        case 'a': case 'arrowleft': setControls((prev) => ({ ...prev, left: true })); break;
        case 'd': case 'arrowright': setControls((prev) => ({ ...prev, right: true })); break;
        default: break;
      }
    };
    const handleKeyUp = (event) => {
       // Ignore keys if input fields are focused
       if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;

       switch (event.key.toLowerCase()) {
        case 'w': case 'arrowup': setControls((prev) => ({ ...prev, forward: false })); break;
        case 's': case 'arrowdown': setControls((prev) => ({ ...prev, backward: false })); break;
        case 'a': case 'arrowleft': setControls((prev) => ({ ...prev, left: false })); break;
        case 'd': case 'arrowright': setControls((prev) => ({ ...prev, right: false })); break;
        default: break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      // Optional: Reset controls on cleanup?
      // setControls({ forward: false, backward: false, left: false, right: false });
    };
  }, []);

  return controls;
};

export default useKeyboardControls; 