import React from 'react';

export default function ToggleSwitch({ label, isOn, onToggle, disabled = false }) {
  return (
    <div className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-gray-100">
      <span className="font-medium text-gray-700">{label}</span>
      
      <button
        onClick={() => !disabled && onToggle(!isOn)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none 
          ${isOn ? 'bg-green-500' : 'bg-gray-300'} 
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform 
            ${isOn ? 'translate-x-6' : 'translate-x-1'}
          `}
        />
      </button>
    </div>
  );
}