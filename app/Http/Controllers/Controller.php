<?php

namespace App\Http\Controllers;

use App\Models\Zone;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

abstract class Controller
{
    /**
     * The zone a request works in. Cashiers are always locked to their own zone.
     * Admin and manager pick one with the X-Zone-Id header (sidebar switcher); none = all zones.
     */
    protected function zoneId(Request $request): ?int
    {
        $user = $request->user();
        if ($user && $user->hasRole('cashier')) {
            return $user->zone_id;
        }
        $id = (int) ($request->header('X-Zone-Id') ?: $request->query('zone_id'));

        return $id > 0 && Zone::whereKey($id)->exists() ? $id : null;
    }

    /** Same as zoneId(), but counter work (billing, coins) must happen in one specific zone. */
    protected function requireZone(Request $request): int
    {
        $id = $this->zoneId($request);
        if (! $id) {
            throw ValidationException::withMessages([
                'zone' => $request->user()?->hasRole('cashier')
                    ? 'Your account has no zone. Ask the admin to set one in Users.'
                    : 'Choose a zone in the sidebar first (not "All zones").',
            ]);
        }

        return $id;
    }
}
