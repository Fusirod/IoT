// MQTT credentials must never be shipped in a browser bundle.
// Realtime sensor state now comes from the authenticated backend API.
export const connectToMQTT = () => {
  throw new Error('Direct browser MQTT is disabled; use /api/sensors/latest');
};
