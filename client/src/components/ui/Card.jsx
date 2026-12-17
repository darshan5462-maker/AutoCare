export default function Card({ children, className = '', padding = 'p-5' }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B] ${padding} ${className}`}
    >
      {children}
    </div>
  );
}
