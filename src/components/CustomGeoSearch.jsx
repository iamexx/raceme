import React from 'react';

function CustomGeoSearch({ 
  searchTerm, 
  onInputChange, 
  onResultSelected, 
  results, 
  isSearching 
}) {
  return (
    <div className="custom-search-area" style={{ marginBottom: '15px', position: 'relative', maxWidth: '500px', margin: '0 auto' }}>
      <input 
        type="text" 
        placeholder="Enter address or place..." 
        value={searchTerm}
        onChange={onInputChange}
        style={{ 
            padding: '10px', 
            width: '100%', 
            boxSizing: 'border-box', 
            borderRadius: '4px', 
            /* Use CSS vars or styles from App.css */
            border: '1px solid #ccc', 
            backgroundColor: '#fff', 
            color: 'var(--color-dark)'
        }} 
      />
      {isSearching && <span style={{ position:'absolute', right:'10px', top:'10px', color:'#888'}}>Searching...</span>}
      {results.length > 0 && (
        <ul style={{
            listStyle: 'none', 
            padding: '0', // Remove default padding
            margin: '2px 0 0 0', 
            position: 'absolute', 
            width: '100%', 
            zIndex: 1000, 
            textAlign: 'left',
            /* Use CSS vars or styles from App.css */
            backgroundColor: '#fff', 
            border: '1px solid #ccc',
            borderTop: 'none',
            borderRadius: '0 0 4px 4px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
            maxHeight: '200px',
            overflowY: 'auto'
        }}>
          {results.map((result, index) => (
            <li 
              key={index} 
              onClick={() => onResultSelected(result)}
              style={{
                  padding: '8px 12px', 
                  cursor: 'pointer', 
                  borderBottom: index < results.length - 1 ? '1px solid #eee' : 'none',
                  color: 'var(--color-dark)' // Use theme color
              }}
              // Simple hover effect (could use CSS classes too)
              onMouseEnter={(e) => e.target.style.backgroundColor = 'var(--color-darker-bg)'}
              onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
            >
              {result.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default CustomGeoSearch; 