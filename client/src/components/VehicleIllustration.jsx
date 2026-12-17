import { API_ORIGIN } from '../services/api';

export default function VehicleIllustration({ vehicle, className = 'h-32 w-52' }) {
  if (vehicle?.vehicleImage) {
    const src = vehicle.vehicleImage.startsWith('http')
      ? vehicle.vehicleImage
      : `${API_ORIGIN}${vehicle.vehicleImage}`;
    return (
      <img
        src={src}
        alt={`${vehicle.make} ${vehicle.model}`}
        className={`rounded-xl object-cover ${className}`}
      />
    );
  }

  const type = vehicle?.vehicleType || 'Hatchback';

  if (type === 'Motorcycle') {
    return (
      <svg viewBox="0 0 240 130" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="120" cy="112" rx="88" ry="8" fill="#E2E8F0" className="dark:fill-slate-800" />
        <circle cx="62" cy="86" r="24" stroke="#1E293B" strokeWidth="7" fill="#F8FAFC" />
        <circle cx="62" cy="86" r="10" fill="#64748B" />
        <circle cx="178" cy="86" r="24" stroke="#1E293B" strokeWidth="7" fill="#F8FAFC" />
        <circle cx="178" cy="86" r="10" fill="#64748B" />
        <path
          d="M62 86L95 54H138L165 38M95 54L122 86H154L178 86"
          stroke="#4F46E5"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M84 48C94 42 118 42 132 50L106 58H84V48Z" fill="#1E293B" />
        <path d="M128 45C142 40 156 44 162 52L144 58L128 45Z" fill="#4F46E5" />
        <circle cx="175" cy="48" r="7" fill="#F59E0B" />
      </svg>
    );
  }

  if (type === 'SUV') {
    return (
      <svg viewBox="0 0 260 130" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="130" cy="112" rx="108" ry="9" fill="#E2E8F0" className="dark:fill-slate-800" />
        <path
          d="M28 84L34 56C36 48 44 42 54 40L82 26C90 22 100 20 112 20H176C188 20 198 25 205 34L222 54C230 57 236 64 236 74V86C236 91 232 95 227 95H35C30 95 27 90 28 84Z"
          fill="#475569"
        />
        <path
          d="M84 28H172C182 28 190 32 195 39L206 52H72L84 28Z"
          fill="#CBD5E1"
        />
        <rect x="132" y="28" width="5" height="24" fill="#475569" />
        <path d="M36 62H50V70H34L36 62Z" fill="#FDE047" />
        <path d="M214 60H234V68H218L214 60Z" fill="#F43F5E" />
        <circle cx="72" cy="95" r="19" fill="#0F172A" />
        <circle cx="72" cy="95" r="10" fill="#94A3B8" />
        <circle cx="192" cy="95" r="19" fill="#0F172A" />
        <circle cx="192" cy="95" r="10" fill="#94A3B8" />
      </svg>
    );
  }

  // Sedan / Hatchback sleek silhouette
  const isSedan = type === 'Sedan';
  return (
    <svg viewBox="0 0 260 130" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="130" cy="112" rx="106" ry="9" fill="#E2E8F0" className="dark:fill-slate-800" />
      <path
        d={
          isSedan
            ? 'M24 85L30 62C33 54 41 49 52 47L86 28C94 23 106 21 118 21H168C180 21 190 26 198 35L214 52L232 58C237 61 239 67 238 76V86C238 91 234 95 229 95H32C26 95 23 90 24 85Z'
            : 'M26 85L32 62C35 54 43 49 54 47L84 26C92 21 104 20 116 20H174C186 20 197 26 204 37L218 56C228 59 234 66 234 76V86C234 91 230 95 225 95H34C28 95 25 90 26 85Z'
        }
        fill="#4F46E5"
      />
      <path d="M88 28H166C175 28 184 32 190 40L199 52H72L88 28Z" fill="#E0E7FF" />
      <rect x="130" y="28" width="4" height="24" fill="#4F46E5" />
      <path d="M32 64H48V71H30L32 64Z" fill="#FEF08A" />
      <path d="M214 62H233V69H218L214 62Z" fill="#FB7185" />
      <circle cx="72" cy="95" r="18" fill="#0F172A" />
      <circle cx="72" cy="95" r="9" fill="#CBD5E1" />
      <circle cx="190" cy="95" r="18" fill="#0F172A" />
      <circle cx="190" cy="95" r="9" fill="#CBD5E1" />
    </svg>
  );
}
