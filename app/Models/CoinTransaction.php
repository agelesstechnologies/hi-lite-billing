<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CoinTransaction extends Model
{
    protected $fillable = ['zone_id', 'customer_id', 'type', 'coins', 'balance_after', 'amount_paid', 'payment_mode', 'offer_id', 'note', 'user_id'];

    protected $casts = ['coins' => 'integer', 'balance_after' => 'integer', 'amount_paid' => 'float'];

    public function items()
    {
        return $this->hasMany(CoinRedemptionItem::class);
    }

    public function customer()
    {
        return $this->belongsTo(Customer::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function zone()
    {
        return $this->belongsTo(Zone::class);
    }

    public function offer()
    {
        return $this->belongsTo(Offer::class);
    }
}
