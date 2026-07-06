const STATUS_CONFIG = {
  connected: { color: 'bg-green-100 text-green-700', dot: 'bg-green-500', label: 'Online' },
  disconnected: { color: 'bg-red-100 text-red-700', dot: 'bg-red-500', label: 'Offline' },
  connecting: { color: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500', label: 'Connecting...' },
};

export default function StatusBadge({ status = 'disconnected' }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.disconnected;

  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${config.color}`}>
      <span className={`w-2 h-2 rounded-full mr-2 ${config.dot} animate-pulse`}></span>
      {config.label}
    </span>
  );
}