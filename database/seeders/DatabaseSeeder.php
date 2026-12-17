<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Demo accounts (password: "password"). Change or disable them before going live.
        foreach ([
            ['name' => 'Admin', 'email' => 'admin@hilite.local', 'phone' => '9000000001', 'role' => 'admin'],
            ['name' => 'Floor Manager', 'email' => 'manager@hilite.local', 'phone' => '9000000002', 'role' => 'manager'],
            ['name' => 'Counter 1', 'email' => 'ride1@hilite.local', 'phone' => '9000000003', 'role' => 'cashier', 'zone_id' => 1],
            ['name' => 'Counter 2', 'email' => 'ride2@hilite.local', 'phone' => '9000000004', 'role' => 'cashier', 'zone_id' => 2],
        ] as $u) {
            User::updateOrCreate(['email' => $u['email']], $u + ['password' => 'password', 'is_active' => true]);
        }

        // Starter catalogue: replace with the real price list in Items.
        $catalogue = [
            ['Rides & Games', '#f59e0b', 18, '999692', [
                ['Bumper Cars', 'RIDE-BUMP', 200], ['Kids Train', 'RIDE-TRAIN', 120],
                ['VR Experience', 'GAME-VR', 250], ['Trampoline (30 min)', 'PLAY-TRAMP', 300],
                ['Game Card Recharge ₹500', 'CARD-500', 500],
            ]],
            ['Entry & Combos', '#38bdf8', 18, '999692', [
                ['Entry Ticket', 'ENTRY', 100], ['Family Combo (4 rides)', 'COMBO-FAM', 699],
                ['Kids Party Package', 'PARTY-KIDS', 4999],
            ]],
            ['Food & Beverages', '#22c55e', 5, '996331', [
                ['Popcorn', 'FNB-POP', 120], ['Soft Drink', 'FNB-SODA', 60],
                ['Cotton Candy', 'FNB-CANDY', 80], ['Coffee', 'FNB-COFFEE', 90],
            ]],
        ];
        foreach ($catalogue as $i => [$name, $color, $gst, $sac, $items]) {
            $cat = Category::updateOrCreate(['name' => $name], ['color' => $color, 'sort_order' => $i]);
            foreach ($items as [$item, $code, $price]) {
                Product::updateOrCreate(['code' => $code], [
                    'zone_id' => 1, 'category_id' => $cat->id, 'name' => $item, 'price' => $price,
                    'gst_rate' => $gst, 'hsn_sac' => $sac, 'is_active' => true,
                ]);
            }
        }

        $this->call([CoinsOffersSeeder::class, Zone2RidesSeeder::class]);
    }
}
