<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    public function index()
    {
        return User::with('zone:id,name')->orderBy('name')->get();
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);

        return User::create($data)->load('zone:id,name');
    }

    public function update(Request $request, User $user)
    {
        $data = $this->validated($request, $user);
        if (empty($data['password'])) {
            unset($data['password']);
        }
        if ($user->is($request->user()) && (($data['role'] ?? 'admin') !== 'admin' || ! ($data['is_active'] ?? true))) {
            throw ValidationException::withMessages(['role' => 'You cannot remove your own admin access.']);
        }
        $user->update($data);
        if (! $user->is_active) {
            $user->tokens()->delete();
        }

        return $user->load('zone:id,name');
    }

    private function validated(Request $request, ?User $user = null): array
    {
        if ($request->filled('phone')) {
            $digits = preg_replace('/\D/', '', $request->phone);
            $request->merge(['phone' => strlen($digits) > 10 ? substr($digits, -10) : $digits]);
        }
        if ($request->filled('email')) {
            $request->merge(['email' => strtolower(trim($request->email))]);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'zone_id' => ['nullable', 'required_if:role,cashier', 'exists:zones,id'],
            'email' => ['nullable', 'required_without:phone', 'email', Rule::unique('users')->ignore($user)],
            'phone' => ['nullable', 'required_without:email', 'regex:/^[6-9]\d{9}$/', Rule::unique('users')->ignore($user)],
            'role' => ['required', Rule::in(User::ROLES)],
            'is_active' => ['boolean'],
            'password' => [$user ? 'nullable' : 'required', 'string', 'min:6'],
        ], [
            'phone.regex' => 'Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9.',
            'zone_id.required_if' => 'Choose the zone this cashier works in.',
        ]);
        // Admins and managers work across all zones.
        if ($data['role'] !== 'cashier') {
            $data['zone_id'] = null;
        }

        return $data;
    }
}
