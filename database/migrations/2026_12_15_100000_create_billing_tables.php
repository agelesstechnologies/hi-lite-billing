<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone', 20)->nullable()->unique()->after('email');
            $table->string('role', 20)->default('cashier')->after('phone'); // admin | manager | cashier
            $table->boolean('is_active')->default(true)->after('role');
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('color', 9)->default('#f59e0b');
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('code', 40)->nullable()->unique();
            $table->string('hsn_sac', 20)->nullable();
            $table->decimal('price', 10, 2);          // selling price, GST inclusive
            $table->decimal('gst_rate', 5, 2)->default(18);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_no', 30)->unique();
            $table->foreignId('user_id')->constrained();
            $table->string('customer_name')->nullable();
            $table->string('customer_phone', 20)->nullable();
            $table->decimal('subtotal', 12, 2);       // sum of taxable values before discount
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('taxable', 12, 2);
            $table->decimal('cgst', 12, 2);
            $table->decimal('sgst', 12, 2);
            $table->decimal('round_off', 6, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->string('payment_mode', 20);       // cash | card | upi
            $table->decimal('amount_received', 12, 2)->nullable();
            $table->string('status', 20)->default('paid'); // paid | cancelled
            $table->string('cancel_reason')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users');
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();
            $table->index(['created_at', 'status']);
        });

        Schema::create('invoice_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('hsn_sac', 20)->nullable();
            $table->decimal('price', 10, 2);
            $table->unsignedInteger('qty');
            $table->decimal('gst_rate', 5, 2);
            $table->decimal('taxable', 12, 2);
            $table->decimal('tax', 12, 2);
            $table->decimal('amount', 12, 2);
        });

        Schema::create('settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->text('value')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
        Schema::dropIfExists('invoice_items');
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('products');
        Schema::dropIfExists('categories');
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['phone']);
            $table->dropColumn(['phone', 'role', 'is_active']);
        });
    }
};
