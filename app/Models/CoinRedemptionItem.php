<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CoinRedemptionItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['coin_transaction_id', 'product_id', 'name', 'qty', 'coins'];

    protected $casts = ['qty' => 'integer', 'coins' => 'integer'];
}
