import React from 'react';
import './LoadingScreen.css';

const LoadingScreen = ({ isVisible, progress = 0, message = "Generating Track..." }) => {
  if (!isVisible) return null;

  return (
    <div className="loading-overlay">
      <div className="loading-content">
        <div className="loading-icon">
          <div className="race-car">
            <div className="car-body"></div>
            <div className="car-wheel front-left"></div>
            <div className="car-wheel front-right"></div>
            <div className="car-wheel back-left"></div>
            <div className="car-wheel back-right"></div>
          </div>
        </div>
        
        <h2 className="loading-title">🏁 RaceMe</h2>
        <p className="loading-message">{message}</p>
        
        <div className="loading-bar-container">
          <div className="loading-bar">
            <div 
              className="loading-progress" 
              style={{ width: `${Math.min(progress, 100)}%` }}
            ></div>
          </div>
          <div className="loading-percentage">{Math.round(progress)}%</div>
        </div>
        
        <div className="loading-steps">
          <div className={`step ${progress > 0 ? 'active' : ''}`}>
            <span className="step-icon">🗺️</span>
            <span className="step-text">Fetching Map Data</span>
          </div>
          <div className={`step ${progress > 25 ? 'active' : ''}`}>
            <span className="step-icon">🛣️</span>
            <span className="step-text">Finding Path</span>
          </div>
          <div className={`step ${progress > 50 ? 'active' : ''}`}>
            <span className="step-icon">🏗️</span>
            <span className="step-text">Building Track</span>
          </div>
          <div className={`step ${progress > 75 ? 'active' : ''}`}>
            <span className="step-icon">✨</span>
            <span className="step-text">Finalizing</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoadingScreen;
