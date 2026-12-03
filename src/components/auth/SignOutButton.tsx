export function SignOutButton({ className = "" }: { className?: string }) {
  return (
    <form action="/auth/deconnexion" method="post">
      <button
        type="submit"
        className={`rounded-full px-4 py-2 text-[0.8125rem] font-medium text-muted transition hover:bg-mist hover:text-ink active:scale-[0.97] ${className}`}
      >
        Se déconnecter
      </button>
    </form>
  );
}
