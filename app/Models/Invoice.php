<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Invoice extends Model
{
    protected $fillable = [
        'zone_id', 'invoice_no', 'user_id', 'customer_id', 'customer_name', 'customer_phone', 'subtotal', 'discount', 'offer_id', 'offer_discount',
        'taxable', 'cgst', 'sgst', 'round_off', 'total', 'payment_mode', 'amount_received',
        'cash_amount', 'upi_amount', 'upi_method', 'status', 'cancel_reason', 'cancelled_by', 'cancelled_at',
    ];

    protected $casts = [
        'subtotal' => 'float', 'discount' => 'float', 'offer_discount' => 'float', 'taxable' => 'float', 'cgst' => 'float',
        'sgst' => 'float', 'round_off' => 'float', 'total' => 'float', 'amount_received' => 'float',
        'cash_amount' => 'float', 'upi_amount' => 'float', 'cancelled_at' => 'datetime',
    ];

    public function items()
    {
        return $this->hasMany(InvoiceItem::class);
    }

    public function zone()
    {
        return $this->belongsTo(Zone::class);
    }

    public function offer()
    {
        return $this->belongsTo(Offer::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
