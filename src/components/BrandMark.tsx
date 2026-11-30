interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'w-8 h-8' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9"
        fill="#151A24"
        stroke="#293243"
        strokeWidth="1.25"
      />
      {/* Prisma arquitetônico representando acervo aberto */}
      <path
        d="M9.5 11.5L18 8.5L26.5 11.5V24.5L18 27.5L9.5 24.5V11.5Z"
        stroke="#648BFF"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M18 8.5V27.5"
        stroke="#293243"
        strokeWidth="1.25"
      />
      {/* Arco lunar característico da identidade Lucker */}
      <path
        d="M21.8 14.3A4.2 4.2 0 1 0 21.8 21.7A3.1 3.1 0 1 1 21.8 14.3Z"
        fill="#52D6D0"
      />
    </svg>
  );
}
