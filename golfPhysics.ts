interface PillButtonProps {
  children: React.ReactNode;
  variant?: 'primary' | 'inverse';
  onClick?: () => void;
  className?: string;
}

export default function PillButton({ children, variant = 'primary', onClick, className = '' }: PillButtonProps) {
  const base = 'px-6 py-3 rounded-full text-sm font-medium transition-all duration-300 cursor-pointer';
  const styles = variant === 'primary'
    ? 'bg-white text-black hover:bg-white/90'
    : 'bg-transparent text-white border border-white/30 hover:bg-white/10';

  return (
    <button onClick={onClick} className={`${base} ${styles} ${className}`}>
      {children}
    </button>
  );
}
