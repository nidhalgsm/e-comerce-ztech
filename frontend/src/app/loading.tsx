export default function Loading() {
  return (
    <div className="container-site py-10" aria-busy="true" aria-label="Chargement">
      <div className="bg-surface h-[420px] animate-pulse rounded-2xl" />
    </div>
  );
}
