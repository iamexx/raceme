import React from 'react';
import HUD from './HUD'; // Assuming HUD component is correctly imported
import '../App.css'; // Keep necessary CSS

// Renamed from RaceView - Only responsible for rendering the HUD overlay
const RaceHUD = ({ 
    hudProgress, 
    trackLength,
    trackType,
    hudSpeed 
}) => {
  
  // Removed Canvas, Physics, and RaceScene logic
  
  return (
    // The wrapping div might not be needed if positioned absolutely in App.jsx
    // <div style={{ width: '100vw', height: '100vh', position: 'relative', pointerEvents: 'none' }}> 
      <HUD 
        currentProgress={hudProgress} 
        trackLength={trackLength}
        trackType={trackType}
        currentSpeed={hudSpeed}
      />
    // </div>
  );
};

export default RaceHUD; 