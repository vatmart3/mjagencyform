export function SignOutButton({ className = "" }: { className?: string }) {
  return (
    <form action="/auth/deconnexion" method="post">
      <button
        type="submit"
        className={`inline-flex min-h-11 items-center rounded-full px-3 text-[0.8125rem] font-medium text-muted sm:px-4 transition hover:bg-mist hover:text-ink active:scale-[0.97] ${className}`}
      >
        <span className="sm:hidden">Déconnexion</span>
        <span className="hidden sm:inline">Se déconnecter</span>
      </button>
    </form>
  );
}
