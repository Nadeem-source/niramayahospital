export function BrandMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#0B5ED7" />
      <path
        d="M14 7.5C14 6.94772 14.4477 6.5 15 6.5H17C17.5523 6.5 18 6.94772 18 7.5V24.5C18 25.0523 17.5523 25.5 17 25.5H15C14.4477 25.5 14 25.0523 14 24.5V7.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M7.5 18C6.94772 18 6.5 17.5523 6.5 17V15C6.5 14.4477 6.94772 14 7.5 14H24.5C25.0523 14 25.5 14.4477 25.5 15V17C25.5 17.5523 25.0523 18 24.5 18H7.5Z"
        fill="#FFFFFF"
      />
      <rect x="14" y="14" width="4" height="4" rx="1" fill="#4ADE80" />
    </svg>
  );
}
