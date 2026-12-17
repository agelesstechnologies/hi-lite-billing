<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('phone', 10)->unique();
            $table->string('address', 500)->nullable(); // required on the customer form; bills may create a customer without it
            $table->string('email')->nullable();
            $table->date('dob')->nullable();
            $table->unsignedInteger('coin_balance')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index('created_at');
        });

        Schema::create('offers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('type', 20);              // recharge_bonus | bill_discount | welcome_bonus
            $table->string('value_type', 10);        // percent | flat
            $table->decimal('value', 10, 2);         // % or flat (coins for bonuses, ₹ for bill discounts)
            $table->decimal('min_amount', 10, 2)->default(0);
            $table->decimal('max_benefit', 10, 2)->nullable();
            $table->date('valid_from')->nullable();
            $table->date('valid_to')->nullable();
            $table->string('description', 255)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('coin_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);              // recharge | bonus | redeem | adjust
            $table->integer('coins');                // + credit / - debit
            $table->unsignedInteger('balance_after');
            $table->decimal('amount_paid', 10, 2)->nullable(); // recharge only
            $table->string('payment_mode', 20)->nullable();
            $table->foreignId('offer_id')->nullable()->constrained()->nullOnDelete();
            $table->string('note', 255)->nullable();
            $table->foreignId('user_id')->constrained();
            $table->timestamps();
            $table->index(['created_at', 'type']);
        });

        Schema::create('coin_redemption_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('coin_transaction_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->unsignedInteger('qty');
            $table->unsignedInteger('coins');        // total for the line
        });

        Schema::table('products', function (Blueprint $table) {
            $table->unsignedInteger('coin_price')->nullable()->after('price'); // null = cannot be redeemed with coins
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->foreignId('customer_id')->nullable()->after('user_id')->constrained()->nullOnDelete();
            $table->foreignId('offer_id')->nullable()->after('discount')->constrained()->nullOnDelete();
            $table->decimal('offer_discount', 12, 2)->default(0)->after('offer_id');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('customer_id');
            $table->dropConstrainedForeignId('offer_id');
            $table->dropColumn('offer_discount');
        });
        Schema::table('products', fn (Blueprint $table) => $table->dropColumn('coin_price'));
        Schema::dropIfExists('coin_redemption_items');
        Schema::dropIfExists('coin_transactions');
        Schema::dropIfExists('offers');
        Schema::dropIfExists('customers');
    }
};
