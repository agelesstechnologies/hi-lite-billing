<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $data = $request->validate([
            'login' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string'],
        ]);

        $login = trim($data['login']);
        $query = User::query();
        if (str_contains($login, '@')) {
            $query->where('email', strtolower($login));
        } else {
            // Accept "98765 43210", "+91 98765-43210" etc.
            $digits = preg_replace('/\D/', '', $login);
            $query->where('phone', strlen($digits) > 10 ? substr($digits, -10) : $digits);
        }
        $user = $query->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['login' => 'Those details do not match our records.']);
        }
        if (! $user->is_active) {
            throw ValidationException::withMessages(['login' => 'This account is disabled. Please contact the manager.']);
        }

        $token = $user->createToken('web')->plainTextToken;

        return response()->json(['token' => $token, 'user' => $user->load('zone:id,name')]);
    }

    public function me(Request $request)
    {
        return $request->user()->load('zone:id,name');
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    /** Demo accounts shown on the login screen; only exposed when APP_ENV=local. */
    public function demoLogins()
    {
        if (! app()->environment('local')) {
            return response()->json([]);
        }

        return response()->json([
            ['label' => 'Admin', 'login' => 'admin@hilite.local', 'password' => 'password'],
            ['label' => 'Manager', 'login' => 'manager@hilite.local', 'password' => 'password'],
            ['label' => 'Ride1', 'login' => 'ride1@hilite.local', 'password' => 'password'],
            ['label' => 'Ride2', 'login' => 'ride2@hilite.local', 'password' => 'password'],
        ]);
    }
}
