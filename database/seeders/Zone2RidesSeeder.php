<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Seeder;

/** Starter rides for Zone 2 (different from Zone 1). Prices are placeholders; edit them in Items. Safe to re-run. */
class Zone2RidesSeeder extends Seeder
{
    public function run(): void
    {
        $rides = Category::firstOrCreate(['name' => 'Rides & Games'], ['color' => '#f59e0b']);
        $entry = Category::firstOrCreate(['name' => 'Entry & Combos'], ['color' => '#38bdf8']);

        $items = [
            // [name, code, price, category]
            ['Go Karts (5 laps)', 'Z2-GOKART', 350, $rides],
            ['Wave Swinger', 'Z2-SWING', 150, $rides],
            ['Drop Tower', 'Z2-DROP', 250, $rides],
            ['Mini Ferris Wheel', 'Z2-FERRIS', 120, $rides],
            ['Merry-Go-Round', 'Z2-CAROUSEL', 100, $rides],
            ['Bungee Trampoline', 'Z2-BUNGEE', 200, $rides],
            ['Rock Climbing Wall', 'Z2-CLIMB', 180, $rides],
            ['Laser Tag (15 min)', 'Z2-LASER', 300, $rides],
            ['7D Cinema', 'Z2-7D', 220, $rides],
            ['Zone 2 Thrill Combo (4 rides)', 'Z2-COMBO', 799, $entry],
        ];

        foreach ($items as [$name, $code, $price, $cat]) {
            Product::updateOrCreate(['code' => $code], [
                'zone_id' => 2, 'category_id' => $cat->id, 'name' => $name, 'price' => $price,
                // single rides can be paid with coins (1 coin = ₹1); the combo is cash/UPI/card only
                'coin_price' => $code === 'Z2-COMBO' ? null : $price,
                'gst_rate' => 18, 'hsn_sac' => '999692', 'is_active' => true,
            ]);
        }
    }
}
