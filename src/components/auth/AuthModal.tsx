import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiClientError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useLogin, useRegister } from '@/queries/useAuth';

const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Informe sua senha'),
});

const registerSchema = z
  .object({
    name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
    username: z.string().min(3, 'Usuário deve ter pelo menos 3 caracteres'),
    email: z.string().email('E-mail inválido'),
    password: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
    confirmPassword: z.string().min(6, 'Confirme sua senha'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'As senhas não conferem',
    path: ['confirmPassword'],
  });

export function sanitizeRedirect(redirect?: string): string {
  if (!redirect || !redirect.startsWith('/')) return '/';
  if (redirect.startsWith('/login') || redirect.startsWith('/register')) return '/';
  return redirect;
}

interface AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: 'login' | 'register';
  redirectTo?: string;
}

export function AuthModal({ open, onOpenChange, initialMode = 'login', redirectTo }: AuthModalProps) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const login = useLogin();
  const registerMutation = useRegister();

  useEffect(() => {
    setMode(initialMode);
    setFormError(null);
  }, [initialMode, open]);

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const registerForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
  });

  const handleLoginSubmit = (values: z.infer<typeof loginSchema>) => {
    setFormError(null);
    login.mutate(values, {
      onSuccess: () => {
        toast.success('Login realizado com sucesso');
        onOpenChange(false);
        if (redirectTo) {
          void navigate({ to: sanitizeRedirect(redirectTo) });
        }
      },
      onError: (err) => {
        setFormError(err instanceof ApiClientError ? err.message : 'Falha ao autenticar.');
      },
    });
  };

  const handleRegisterSubmit = (values: z.infer<typeof registerSchema>) => {
    setFormError(null);
    registerMutation.mutate(
      {
        name: values.name,
        username: values.username,
        email: values.email,
        password: values.password,
      },
      {
        onSuccess: () => {
          toast.success('Conta criada com sucesso');
          onOpenChange(false);
          if (redirectTo) {
            void navigate({ to: sanitizeRedirect(redirectTo) });
          }
        },
        onError: (err) => {
          if (err instanceof ApiClientError) {
            setFormError(err.message);
            if (err.fieldErrors) {
              for (const [field, msg] of Object.entries(err.fieldErrors)) {
                if (msg && (field === 'email' || field === 'username' || field === 'name' || field === 'password')) {
                  registerForm.setError(field, { message: msg });
                }
              }
            }
          } else {
            setFormError('Erro ao criar conta.');
          }
        },
      },
    );
  };

  const handleOutOfScopeSocial = () => {
    // Ação fora do escopo do desafio: não simula autenticação externa nem polui com toasts
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px] border-[#3f2319] border-b-4 border-b-[#d28a4c] bg-[#241612] p-6 sm:p-8">
        <DialogTitle className="sr-only">{mode === 'login' ? 'Entrar na Kurio' : 'Criar conta na Kurio'}</DialogTitle>
        <DialogDescription className="sr-only">
          Autenticação do colecionador no marketplace KURIO.
        </DialogDescription>

        <div role="tablist" aria-label="Autenticação" className="flex items-center justify-center gap-4 text-base">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setFormError(null);
            }}
            className={`cursor-pointer transition-colors ${
              mode === 'login' ? 'font-bold text-[#e89b55]' : 'text-[#f5f1eb] hover:text-[#e89b55]'
            }`}
          >
            Entrar
          </button>
          <span className="text-[#55321f]" aria-hidden="true">|</span>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setFormError(null);
            }}
            className={`cursor-pointer transition-colors ${
              mode === 'register' ? 'font-bold text-[#e89b55]' : 'text-[#f5f1eb] hover:text-[#e89b55]'
            }`}
          >
            Criar conta
          </button>
        </div>

        {mode === 'login' ? (
          <div className="mt-4 space-y-4">
            <p className="text-center text-xs leading-5 text-[#cfb28c]">
              Entre para gerenciar sua carteira, coleção e perfil de criador.
            </p>

            <form onSubmit={loginForm.handleSubmit(handleLoginSubmit)} className="space-y-3.5">
              <div>
                <label htmlFor="login-email" className="sr-only">
                  E-mail
                </label>
                <Input
                  id="login-email"
                  type="email"
                  placeholder="contato@email.com"
                  {...loginForm.register('email')}
                  aria-invalid={Boolean(loginForm.formState.errors.email)}
                />
                {loginForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-[#f87171]">{loginForm.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="login-password" className="sr-only">
                  Senha
                </label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Sua senha"
                    {...loginForm.register('password')}
                    aria-invalid={Boolean(loginForm.formState.errors.password)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#cfb28c] hover:text-[#f5f1eb] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {loginForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-[#f87171]">{loginForm.formState.errors.password.message}</p>
                )}
                <div className="mt-1.5 text-right">
                  <button
                    type="button"
                    onClick={handleOutOfScopeSocial}
                    className="text-[11px] text-[#cfb28c] hover:text-[#e89b55] cursor-pointer"
                  >
                    Esqueceu a senha?
                  </button>
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-[6px] border border-[#7f1d1d] bg-[#140d0a] p-2.5 text-xs text-[#f87171]"
                >
                  {formError}
                </div>
              )}

              <Button type="submit" disabled={login.isPending} className="w-full">
                {login.isPending ? 'Entrando...' : 'Entrar'}
              </Button>
            </form>

            <div className="space-y-2.5 border-t border-[#3f2319] pt-4 text-center">
              <p className="text-[11px] text-[#cfb28c]">Ou continue com</p>
              <div className="grid grid-cols-1 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleOutOfScopeSocial}
                  className="w-full justify-center gap-2.5 font-normal text-[#f5f1eb]"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.1 0-.6-.1-1.1-.2-1.6H12z"
                    />
                    <path
                      fill="#34A853"
                      d="M3.7 7.6l3.2 2.3C7.8 7.7 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.6 12 2.6 8.3 2.6 5.2 4.7 3.7 7.6z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M12 21.4c2.5 0 4.6-.8 6.2-2.2l-2.9-2.4c-.8.5-1.9.9-3.3.9-3.8 0-5.1-2.5-5.4-3.8l-3.2 2.5c1.5 3 4.7 5 8.6 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M21 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2.1 2.8l2.9 2.4c1.7-1.6 2.8-4 2.8-7.5z"
                    />
                  </svg>
                  Continuar com Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleOutOfScopeSocial}
                  className="w-full justify-center gap-2.5 font-normal text-[#f5f1eb]"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#1877F2"
                      d="M22.7 12.1c0-5.9-4.8-10.7-10.7-10.7S1.3 6.2 1.3 12.1c0 5.3 3.9 9.7 9 10.5v-7.4H7.6v-3.1h2.7V9.7c0-2.7 1.6-4.2 4-4.2 1.2 0 2.4.2 2.4.2v2.6h-1.3c-1.3 0-1.7.8-1.7 1.6v2h3l-.5 3.1h-2.5v7.4c5.1-.8 9-5.2 9-10.5z"
                    />
                  </svg>
                  Continuar com Facebook
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="text-center text-xs leading-5 text-[#cfb28c]">
              Crie seu perfil de colecionador e conecte uma carteira quando quiser.
            </p>

            <form onSubmit={registerForm.handleSubmit(handleRegisterSubmit)} className="space-y-3">
              <div>
                <label htmlFor="reg-name" className="sr-only">
                  Nome de exibição
                </label>
                <Input
                  id="reg-name"
                  placeholder="Nome de exibição"
                  {...registerForm.register('name')}
                  aria-invalid={Boolean(registerForm.formState.errors.name)}
                />
                {registerForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-[#f87171]">{registerForm.formState.errors.name.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-username" className="sr-only">
                  Nome de usuário
                </label>
                <Input
                  id="reg-username"
                  placeholder="Nome de usuário"
                  {...registerForm.register('username')}
                  aria-invalid={Boolean(registerForm.formState.errors.username)}
                />
                {registerForm.formState.errors.username && (
                  <p className="mt-1 text-xs text-[#f87171]">{registerForm.formState.errors.username.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-email" className="sr-only">
                  E-mail
                </label>
                <Input
                  id="reg-email"
                  type="email"
                  placeholder="Digite seu e-mail"
                  {...registerForm.register('email')}
                  aria-invalid={Boolean(registerForm.formState.errors.email)}
                />
                {registerForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-[#f87171]">{registerForm.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-password" className="sr-only">
                  Senha
                </label>
                <div className="relative">
                  <Input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Senha"
                    {...registerForm.register('password')}
                    aria-invalid={Boolean(registerForm.formState.errors.password)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#cfb28c] hover:text-[#f5f1eb] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {registerForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-[#f87171]">{registerForm.formState.errors.password.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="sr-only">
                  Confirmar senha
                </label>
                <Input
                  id="reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Confirmar senha"
                  {...registerForm.register('confirmPassword')}
                  aria-invalid={Boolean(registerForm.formState.errors.confirmPassword)}
                />
                {registerForm.formState.errors.confirmPassword && (
                  <p className="mt-1 text-xs text-[#f87171]">
                    {registerForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-[6px] border border-[#7f1d1d] bg-[#140d0a] p-2.5 text-xs text-[#f87171]"
                >
                  {formError}
                </div>
              )}

              <Button type="submit" disabled={registerMutation.isPending} className="w-full">
                {registerMutation.isPending ? 'Criando conta...' : 'Criar conta'}
              </Button>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
