import { Head, useForm, router } from '@inertiajs/react';
import React from 'react';
import axios from 'axios';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

type LoginForm = {
    email: string;
    password: string;
    remember: boolean;
};

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const { data, setData, processing, errors, setError, reset } = useForm<Required<LoginForm>>({
        email: '',
        password: '',
        remember: false,
    });
    const [loading, setLoading] = React.useState(false);

    const submit: FormEventHandler = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError({ email: '', password: '', remember: '' });
        try {
            // Get CSRF cookie for Sanctum
            await axios.get('/sanctum/csrf-cookie', { withCredentials: true });
            // Login request
            await axios.post(
                '/login',
                {
                    email: data.email,
                    password: data.password,
                },
                { withCredentials: true }
            );
            // Optionally test authentication
            await axios.get('/user', { withCredentials: true });
            // Redirect or update UI
            router.visit('/dashboard');
        } catch (err) {
            const error = err as { response?: { data?: { errors?: Record<string, string>; message?: string } } };
            if (error.response && error.response.data && error.response.data.errors) {
                setError({
                    email: error.response.data.errors.email || '',
                    password: error.response.data.errors.password || '',
                    remember: '',
                });
            } else if (error.response && error.response.data && error.response.data.message) {
                setError({ email: error.response.data.message, password: '', remember: '' });
            } else {
                setError({ email: 'Login failed. Please try again.', password: '', remember: '' });
            }
        } finally {
            setLoading(false);
            reset('password');
        }
    };

    return (
        <AuthLayout title="Log in to your account" description="Enter your email and password below to log in">
            <Head title="Log in" />
            <form className="flex flex-col gap-6" onSubmit={submit}>
                <div className="grid gap-6">
                    <div className="grid gap-2">
                        <Label htmlFor="email">Email address</Label>
                        <Input
                            id="email"
                            type="email"
                            required
                            autoFocus
                            tabIndex={1}
                            autoComplete="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="email@example.com"
                        />
                        <InputError message={errors.email} />
                    </div>
                    <div className="grid gap-2">
                        <div className="flex items-center">
                            <Label htmlFor="password">Password</Label>
                            {canResetPassword && (
                                <TextLink href={route('password.request')} className="ml-auto text-sm" tabIndex={5}>
                                    Forgot password?
                                </TextLink>
                            )}
                        </div>
                        <Input
                            id="password"
                            type="password"
                            required
                            tabIndex={2}
                            autoComplete="current-password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="Password"
                        />
                        <InputError message={errors.password} />
                    </div>
                    <div className="flex items-center space-x-3">
                        <Checkbox
                            id="remember"
                            name="remember"
                            checked={data.remember}
                            onClick={() => setData('remember', !data.remember)}
                            tabIndex={3}
                        />
                        <Label htmlFor="remember">Remember me</Label>
                    </div>
                    <Button type="submit" className="mt-4 w-full" tabIndex={4} disabled={processing || loading}>
                        {(processing || loading) && <LoaderCircle className="size-4 motion-safe:animate-spin" />}
                        Log in
                    </Button>
                </div>
                <div className="text-muted-foreground text-center text-sm">
                    Don't have an account?{' '}
                    <TextLink href={route('register')} tabIndex={5}>
                        Sign up
                    </TextLink>
                </div>
            </form>
            {status && <div className="mb-4 text-sm font-medium text-success">{status}</div>}
        </AuthLayout>
    );
}
