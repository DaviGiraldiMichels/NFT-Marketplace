import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiClientError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLogin, useRegister } from '@/queries/useAuth';

const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Informe sua senha'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  username: z.string().min(3, 'Usuário deve ter pelo menos 3 caracteres'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
});

function sanitizeRedirect(redirect?: string): string {
  if (!redirect || !redirect.startsWith('/')) return '/';
  if (redirect.startsWith('/login') || redirect.startsWith('/register')) return '/';
  return redirect;
}

export function LoginPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: '/login' });
  const login = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = (values: z.infer<typeof loginSchema>) => {
    setFormError(null);
    login.mutate(values, {
      onSuccess: () => {
        toast.success('Login realizado com sucesso');
        const target = sanitizeRedirect(search.redirect);
        void navigate({ to: target });
      },
      onError: (err) => {
        setFormError(err instanceof ApiClientError ? err.message : 'Falha ao autenticar.');
      },
    });
  };

  const fillDemo = (email: string, password: string) => {
    setValue('email', email);
    setValue('password', password);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-200px)] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-[10px] border border-[#3f2319] border-b-4 border-b-[#d28a4c] bg-[#241612] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-center gap-4 text-base">
          <span className="font-bold text-[#e89b55]">Entrar</span>
          <span className="text-[#55321f]">|</span>
          <Link to="/register" search={{ redirect: search.redirect }} className="text-[#f5f1eb] hover:text-[#e89b55]">
            Criar conta
          </Link>
        </div>

        <p className="text-center text-xs leading-5 text-[#cfb28c]">
          Entre para gerenciar sua carteira, coleção e perfil de criador.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="sr-only">
              E-mail
            </label>
            <Input
              id="login-email"
              type="email"
              placeholder="contato@email.com"
              {...register('email')}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && <p className="mt-1 text-xs text-[#f87171]">{errors.email.message}</p>}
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
                {...register('password')}
                aria-invalid={Boolean(errors.password)}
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
            {errors.password && <p className="mt-1 text-xs text-[#f87171]">{errors.password.message}</p>}
          </div>

          {formError && (
            <div role="alert" className="rounded-[6px] border border-[#7f1d1d] bg-[#140d0a] p-2.5 text-xs text-[#f87171]">
              {formError}
            </div>
          )}

          <Button type="submit" disabled={login.isPending} className="w-full">
            {login.isPending ? 'Entrando...' : 'Entrar'}
          </Button>
        </form>

        <div className="space-y-2 border-t border-[#3f2319] pt-4 text-center">
          <p className="text-[11px] text-[#9a8268]">Credenciais fictícias para teste:</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => fillDemo('marina@kurio.art', 'Kurio@2026')}
              className="h-7 text-[11px]"
            >
              Marina (Demo 1)
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => fillDemo('lucas@kurio.art', 'Collector@123')}
              className="h-7 text-[11px]"
            >
              Lucas (Demo 2)
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: '/register' });
  const registerMutation = useRegister();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = (values: z.infer<typeof registerSchema>) => {
    setFormError(null);
    registerMutation.mutate(values, {
      onSuccess: () => {
        toast.success('Conta criada com sucesso');
        const target = sanitizeRedirect(search.redirect);
        void navigate({ to: target });
      },
      onError: (err) => {
        if (err instanceof ApiClientError) {
          setFormError(err.message);
          if (err.fieldErrors) {
            for (const [field, msg] of Object.entries(err.fieldErrors)) {
              if (msg && (field === 'email' || field === 'username' || field === 'name' || field === 'password')) {
                setError(field, { message: msg });
              }
            }
          }
        } else {
          setFormError('Erro ao criar conta.');
        }
      },
    });
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-200px)] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-[10px] border border-[#3f2319] border-b-4 border-b-[#d28a4c] bg-[#241612] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-center gap-4 text-base">
          <Link to="/login" search={{ redirect: search.redirect }} className="text-[#f5f1eb] hover:text-[#e89b55]">
            Entrar
          </Link>
          <span className="text-[#55321f]">|</span>
          <span className="font-bold text-[#e89b55]">Criar conta</span>
        </div>

        <p className="text-center text-xs leading-5 text-[#cfb28c]">
          Crie sua conta de colecionador para salvar favoritos, carteiras e finalizar pedidos.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1 block text-xs text-[#f5f1eb]">
              Nome de exibição
            </label>
            <Input id="reg-name" placeholder="Seu nome" {...register('name')} aria-invalid={Boolean(errors.name)} />
            {errors.name && <p className="mt-1 text-xs text-[#f87171]">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="reg-username" className="mb-1 block text-xs text-[#f5f1eb]">
              Nome de usuário
            </label>
            <Input
              id="reg-username"
              placeholder="ex: colecionador"
              {...register('username')}
              aria-invalid={Boolean(errors.username)}
            />
            {errors.username && <p className="mt-1 text-xs text-[#f87171]">{errors.username.message}</p>}
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs text-[#f5f1eb]">
              E-mail
            </label>
            <Input
              id="reg-email"
              type="email"
              placeholder="contato@email.com"
              {...register('email')}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && <p className="mt-1 text-xs text-[#f87171]">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1 block text-xs text-[#f5f1eb]">
              Senha
            </label>
            <div className="relative">
              <Input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Mínimo 6 caracteres"
                {...register('password')}
                aria-invalid={Boolean(errors.password)}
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
            {errors.password && <p className="mt-1 text-xs text-[#f87171]">{errors.password.message}</p>}
          </div>

          {formError && (
            <div role="alert" className="rounded-[6px] border border-[#7f1d1d] bg-[#140d0a] p-2.5 text-xs text-[#f87171]">
              {formError}
            </div>
          )}

          <Button type="submit" disabled={registerMutation.isPending} className="w-full">
            {registerMutation.isPending ? 'Criando conta...' : 'Criar conta'}
          </Button>
        </form>
      </div>
    </div>
  );
}
