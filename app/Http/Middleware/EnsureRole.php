<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles)
    {
        if (! $request->user() || ! $request->user()->hasRole(...$roles)) {
            return response()->json(['message' => 'You do not have access to this section.'], 403);
        }

        return $next($request);
    }
}
