<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('zones', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60)->unique();
            $table->string('bill_prefix', 8)->unique();   // bill numbers: PREFIX/FY/00001, per zone
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Everything that exists today is Zone 1; it keeps the current bill prefix so numbering continues.
        $prefix = DB::table('settings')->where('key', 'invoice_prefix')->value('value') ?: 'HB';
        $now = now();
        DB::table('zones')->insert([
            ['id' => 1, 'name' => 'Zone 1', 'bill_prefix' => $prefix, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['id' => 2, 'name' => 'Zone 2', 'bill_prefix' => $prefix === 'HB2' ? 'HBZ2' : 'HB2', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
        ]);

        // Cashiers belong to one zone; admin and manager (zone_id null) work across zones.
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('zone_id')->nullable()->after('role')->constrained()->nullOnDelete();
        });
        DB::table('users')->where('role', 'cashier')->update(['zone_id' => 1]);

        foreach (['products', 'invoices', 'coin_transactions'] as $t) {
            Schema::table($t, function (Blueprint $table) {
                $table->foreignId('zone_id')->nullable()->after('id')->constrained();
            });
            DB::table($t)->update(['zone_id' => 1]);
        }
    }

    public function down(): void
    {
        foreach (['coin_transactions', 'invoices', 'products', 'users'] as $t) {
            Schema::table($t, fn (Blueprint $table) => $table->dropConstrainedForeignId('zone_id'));
        }
        Schema::dropIfExists('zones');
    }
};
