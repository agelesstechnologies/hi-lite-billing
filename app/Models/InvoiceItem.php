<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InvoiceItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['invoice_id', 'product_id', 'name', 'hsn_sac', 'price', 'qty', 'gst_rate', 'taxable', 'tax', 'amount'];

    protected $casts = [
        'price' => 'float', 'qty' => 'integer', 'gst_rate' => 'float',
        'taxable' => 'float', 'tax' => 'float', 'amount' => 'float',
    ];
}
