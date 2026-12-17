<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Zone;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ZoneController extends Controller
{
    public function index()
    {
        return Zone::orderBy('id')->get();
    }

    public function store(Request $request)
    {
        return Zone::create($this->validated($request));
    }

    public function update(Request $request, Zone $zone)
    {
        $zone->update($this->validated($request, $zone));

        return $zone;
    }

    private function validated(Request $request, ?Zone $zone = null): array
    {
        if ($request->filled('bill_prefix')) {
            $request->merge(['bill_prefix' => strtoupper(trim($request->bill_prefix))]);
        }

        return $request->validate([
            'name' => ['required', 'string', 'max:60', Rule::unique('zones')->ignore($zone)],
            'bill_prefix' => ['required', 'alpha_num', 'max:8', Rule::unique('zones')->ignore($zone)],
            'is_active' => ['boolean'],
        ], ['bill_prefix.unique' => 'Another zone already uses this bill prefix.']);
    }
}
