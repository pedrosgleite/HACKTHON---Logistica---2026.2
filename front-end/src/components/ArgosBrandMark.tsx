interface ArgosBrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

export function ArgosBrandMark({ size = 'md' }: ArgosBrandMarkProps) {
  const dimensions =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-xl' : 'h-10 w-10 rounded-xl';
  const iconSize = size === 'sm' ? 20 : size === 'lg' ? 30 : 24;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border border-[#36CFFF]/25 bg-[#0C1E35] ${dimensions}`}
      aria-hidden="true"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4.5 18C7.8 11.7 12.6 8.5 18 8.5C23.4 8.5 28.2 11.7 31.5 18C28.2 24.3 23.4 27.5 18 27.5C12.6 27.5 7.8 24.3 4.5 18Z"
          stroke="#36CFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="18"
          cy="18"
          r="4.7"
          stroke="#36CFFF"
          strokeWidth="2.2"
        />
        <circle cx="18" cy="18" r="1.9" fill="#36CFFF" />
      </svg>
    </span>
  );
}
