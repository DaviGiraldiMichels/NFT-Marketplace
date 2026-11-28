import { useNavigate, useSearch } from '@tanstack/react-router';
import { AuthModal } from '@/components/auth/AuthModal';
import { HomePage } from '@/pages/HomePage';

export function LoginPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: '/login' });

  return (
    <>
      <HomePage />
      <AuthModal
        open
        initialMode="login"
        redirectTo={search.redirect ?? '/'}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            void navigate({ to: '/' });
          }
        }}
      />
    </>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: '/register' });

  return (
    <>
      <HomePage />
      <AuthModal
        open
        initialMode="register"
        redirectTo={search.redirect ?? '/'}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            void navigate({ to: '/' });
          }
        }}
      />
    </>
  );
}
