// Custom font loader to handle unsupported font features
export const loadFonts = () => {
  // Suppress console errors for unsupported font features
  const originalConsoleError = console.error;
  
  console.error = function(msg, ...args) {
    // Filter out font-related errors
    if (typeof msg === 'string' && 
        (msg.includes('unsupported GPOS table') || 
         msg.includes('unsupported GSUB table'))) {
      // Ignore these specific errors
      return;
    }
    
    // Pass through other errors
    return originalConsoleError.apply(console, [msg, ...args]);
  };
  
  // Load fonts here if needed
  // Example: document.fonts.load('16px "Your Font"')
  
  // Return a cleanup function to restore console.error
  return () => {
    console.error = originalConsoleError;
  };
};
