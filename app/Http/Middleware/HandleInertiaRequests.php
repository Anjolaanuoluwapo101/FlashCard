<?php

namespace App\Http\Middleware;

use Illuminate\Support\Facades\Cache;
use Illuminate\Http\Request;
use Inertia\Middleware;
use Tighten\Ziggy\Ziggy;
use Illuminate\Support\Facades\Auth;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    private const AI_MODELS_CACHE_SECONDS = 600;

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            'ziggy' => fn(): array => [
                ...(new Ziggy)->toArray(),
                'location' => $request->url(),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            // Only models with a backend are offered, and the saved key is reduced to a has_key flag.
            // The model list barely changes, so it is cached instead of queried on every page visit.
            'aiModels' => fn () => Cache::remember('shared:ai_models', self::AI_MODELS_CACHE_SECONDS, fn () => \App\Models\AiModel::all()
                ->filter(fn ($m) => $m->provider())
                ->map(fn ($m) => ['id' => $m->id, 'name' => $m->name, 'required_params' => $m->paramKeys()])
                ->values()
                ->all()),
            'userAiModelSettings' => fn () => $user
                ? $user->aiModelSettings()->get()->map(fn ($s) => [
                    'ai_model_id' => $s->ai_model_id,
                    'is_active' => $s->is_active,
                    'has_key' => !empty($s->api_key),
                    'params' => $s->params ?? [],
                ])->values()
                : [],
        ];
    }
}
