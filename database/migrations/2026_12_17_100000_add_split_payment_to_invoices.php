<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Mixed (UPI + cash) bills: how much of the total came by each tender,
     * and for UPI whether it was the desk standee or a dynamic QR.
     */
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->decimal('cash_amount', 12, 2)->nullable()->after('amount_received');
            $table->decimal('upi_amount', 12, 2)->nullable()->after('cash_amount');
            $table->string('upi_method', 20)->nullable()->after('upi_amount'); // standee | qr
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['cash_amount', 'upi_amount', 'upi_method']);
        });
    }
};
