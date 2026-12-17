<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/** Starter coin prices. Safe to re-run; edit everything later in the app. */
class CoinsOffersSeeder extends Seeder
{
    public function run(): void
    {
        // Rides & games can be paid with coins (1 coin = ₹1 by default). Food and combos stay cash-only.
        Product::whereHas('category', fn ($q) => $q->where('name', 'Rides & Games'))
            ->whereNull('coin_price')->where('code', '!=', 'CARD-500')
            ->each(fn ($p) => $p->update(['coin_price' => (int) round($p->price)]));

    }
}
