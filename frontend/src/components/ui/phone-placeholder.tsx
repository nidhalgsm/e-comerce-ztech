/** Dessin de téléphone quand un produit n’a pas encore de photo. */
export function PhonePlaceholder({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 84 150" fill="none" className={className}>
      <rect x="2" y="2" width="80" height="146" rx="16" stroke="#2F2F2F" strokeWidth="3" />
      <rect x="8" y="10" width="68" height="128" rx="10" fill="#E4E4E7" />
      <rect x="32" y="6" width="20" height="3" rx="1.5" fill="#2F2F2F" />
    </svg>
  );
}
