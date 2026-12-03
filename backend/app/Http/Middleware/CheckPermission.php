<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckPermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $admin = $request->user();

        if (! $admin || ! $admin->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated or inactive account.',
            ], 401);
        }

        if (! $admin->hasPermission($permission)) {
            return response()->json([
                'success' => false,
                'message' => "Forbidden: missing required permission ({$permission}).",
            ], 403);
        }

        return $next($request);
    }
}
