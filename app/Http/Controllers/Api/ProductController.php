<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        return Product::with('category:id,name,color', 'zone:id,name')
            ->when($this->zoneId($request), fn ($q, $zone) => $q->where('zone_id', $zone))
            ->when($request->boolean('active'), fn ($q) => $q->where('is_active', true))
            ->when($request->filled('q'), fn ($q) => $q->where(fn ($w) => $w
                ->where('name', 'like', '%'.$request->q.'%')
                ->orWhere('code', 'like', '%'.$request->q.'%')))
            ->orderBy('name')
            ->get();
    }

    public function store(Request $request)
    {
        return Product::create($this->validated($request))->load('category:id,name,color', 'zone:id,name');
    }

    public function update(Request $request, Product $product)
    {
        $product->update($this->validated($request, $product));

        return $product->load('category:id,name,color', 'zone:id,name');
    }

    public function destroy(Product $product)
    {
        $product->delete();

        return response()->noContent();
    }

    private function validated(Request $request, ?Product $product = null): array
    {
        // Each item belongs to one zone; defaults to the zone the admin is working in.
        if (! $request->filled('zone_id') && ($zone = $product?->zone_id ?? $this->zoneId($request))) {
            $request->merge(['zone_id' => $zone]);
        }

        return $request->validate([
            'zone_id' => ['required', 'exists:zones,id'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:150'],
            'code' => ['nullable', 'string', 'max:40', Rule::unique('products')->ignore($product)],
            'hsn_sac' => ['nullable', 'string', 'max:20'],
            'price' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'coin_price' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'gst_rate' => ['required', Rule::in([0, 5, 12, 18, 28])],
            'is_active' => ['boolean'],
        ]);
    }
}
